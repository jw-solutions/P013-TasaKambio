#!/usr/bin/env python3
"""Generador estatico determinista unico para RateCents (Guia Maestra v2.1).

Cero dependencias externas (Python 3.11+ estandar).
Genera de forma determinista e idempotente:
  - pares/<slug>/index.html  (paginas SEO dedicadas por par de divisas)
  - posts/<slug>/index.html  (guias/articulos estaticos + manifiesto atomico)
  - sitemap.xml y robots.txt en la raiz
  - 8 etiquetas hreflang (x-default + 7 idiomas), JSON-LD y CSP 1:1 desde _headers
"""

from __future__ import annotations

import html
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SUPPORTED_LANGS = ("es", "en", "pt-BR", "pt-PT", "fr", "de", "it")
EXCLUDED_SLUGS = frozenset(
    {
        "tasas-de-cambio-bcv-hoy",
        "comision-para-retiro-de-dolares-en-bancos",
    }
)
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
SECRET_OR_PII_PATTERNS = (
    re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
    re.compile(r"\bsk-[0-9A-Za-z]{20,}\b"),
    re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
    re.compile(r"\b(?:V|E|J|G)-\d{6,9}\b"),
)

PRIORITY_PAIRS = (
    # Cruces directos e inversos principales (12)
    ("usd-a-ves", "USD", "VES", "Dólar estadounidense (USD) a Bolívar venezolano (VES)"),
    ("ves-a-usd", "VES", "USD", "Bolívar venezolano (VES) a Dólar estadounidense (USD)"),
    ("eur-a-ves", "EUR", "VES", "Euro (EUR) a Bolívar venezolano (VES)"),
    ("ves-a-eur", "VES", "EUR", "Bolívar venezolano (VES) a Euro (EUR)"),
    ("cop-a-ves", "COP", "VES", "Peso colombiano (COP) a Bolívar venezolano (VES)"),
    ("ves-a-cop", "VES", "COP", "Bolívar venezolano (VES) a Peso colombiano (COP)"),
    ("clp-a-ves", "CLP", "VES", "Peso chileno (CLP) a Bolívar venezolano (VES)"),
    ("ves-a-clp", "VES", "CLP", "Bolívar venezolano (VES) a Peso chileno (CLP)"),
    ("pen-a-ves", "PEN", "VES", "Sol peruano (PEN) a Bolívar venezolano (VES)"),
    ("ves-a-pen", "VES", "PEN", "Bolívar venezolano (VES) a Sol peruano (PEN)"),
    ("eur-a-usd", "EUR", "USD", "Euro (EUR) a Dólar estadounidense (USD)"),
    ("usd-a-eur", "USD", "EUR", "Dólar estadounidense (USD) a Euro (EUR)"),
    # Cruces regionales de remesas (8)
    ("usd-a-cop", "USD", "COP", "Dólar estadounidense (USD) a Peso colombiano (COP)"),
    ("cop-a-usd", "COP", "USD", "Peso colombiano (COP) a Dólar estadounidense (USD)"),
    ("usd-a-clp", "USD", "CLP", "Dólar estadounidense (USD) a Peso chileno (CLP)"),
    ("clp-a-usd", "CLP", "USD", "Peso chileno (CLP) a Dólar estadounidense (USD)"),
    ("usd-a-pen", "USD", "PEN", "Dólar estadounidense (USD) a Sol peruano (PEN)"),
    ("pen-a-usd", "PEN", "USD", "Sol peruano (PEN) a Dólar estadounidense (USD)"),
    ("clp-a-cop", "CLP", "COP", "Peso chileno (CLP) a Peso colombiano (COP)"),
    ("cop-a-clp", "COP", "CLP", "Peso colombiano (COP) a Peso chileno (CLP)"),
)

REFERENCE_AMOUNTS = (1, 5, 10, 20, 50, 100, 500, 1000)


def extract_csp_from_headers(root_dir: Path = ROOT) -> str:
    headers_text = (root_dir / "_headers").read_text(encoding="utf-8")
    m = re.search(r"^\s*Content-Security-Policy:\s*(.+)$", headers_text, re.MULTILINE)
    if not m:
        raise ValueError("No se encontro Content-Security-Policy en _headers")
    raw_csp = m.group(1).strip()
    # frame-ancestors solo aplica en cabeceras HTTP; las etiquetas <meta> conservan la politica base 1:1.
    meta_csp = re.sub(r";\s*frame-ancestors\s+[^;]+", "", raw_csp).strip().rstrip(";")
    return meta_csp


def resolve_canonical_base_url(cfg: dict) -> str:
    domain = str(cfg.get("brand", {}).get("domain") or "").strip()
    if domain:
        clean = re.sub(r"^https?://", "", domain, flags=re.IGNORECASE).rstrip("/")
        return f"https://{clean}"
    canonical = str(cfg.get("brand", {}).get("canonicalBaseUrl") or "").strip().rstrip("/")
    if not canonical:
        raise ValueError("Debe definirse brand.domain o brand.canonicalBaseUrl en site.config.json")
    return canonical


def build_hreflang_links(canonical_url: str) -> str:
    lines = [f'  <link rel="alternate" hreflang="x-default" href="{html.escape(canonical_url, quote=True)}">']
    for lang in SUPPORTED_LANGS:
        href = canonical_url if lang == "es" else f"{canonical_url}?lang={lang}"
        lines.append(f'  <link rel="alternate" hreflang="{lang}" href="{html.escape(href, quote=True)}">')
    return "\n".join(lines)


def build_header_html(brand_name: str, badge_key: str, badge_text: str, rel_root: str) -> str:
    safe_brand = html.escape(brand_name, quote=True)
    return f"""  <header class="site-header">
    <div class="container site-header__inner">
      <div class="brand-block">
        <a class="brand-link" href="{rel_root}index.html" aria-label="{safe_brand} Inicio" data-i18n-aria="nav.homeAria">
          <img class="brand-wordmark" src="{rel_root}assets/brand/wordmark.svg" alt="{safe_brand}" width="164" height="32">
        </a>
        <span class="brand-badge" data-i18n="{badge_key}">{html.escape(badge_text)}</span>
      </div>

      <nav class="main-nav" aria-label="Navegación principal" data-i18n-aria="nav.aria">
        <a class="nav-link" href="{rel_root}index.html" data-i18n="nav.calculator">Calculadora</a>
        <a class="nav-link" href="{rel_root}proyeccion.html" data-i18n="nav.projection">Historial y Proyección X</a>
      </nav>

      <div class="header-controls">
        <span class="nav-user-badge" aria-live="polite"></span>
        <select id="rc-ui-lang" class="rc-lang-select" aria-label="Seleccionar idioma" data-i18n-aria="nav.langLabel">
          <option value="es">Español</option>
          <option value="en">English</option>
          <option value="pt-BR">Português (BR)</option>
          <option value="pt-PT">Português (PT)</option>
          <option value="fr">Français</option>
          <option value="de">Deutsch</option>
          <option value="it">Italiano</option>
        </select>
        <button id="rc-theme-toggle" type="button" class="icon-btn" aria-pressed="false" aria-label="Cambiar tema claro u oscuro" data-i18n-aria="nav.themeToggle">☀</button>
        <button id="rc-menu-toggle" type="button" class="icon-btn mobile-menu-btn" aria-expanded="false" aria-controls="rc-mobile-nav" aria-label="Abrir menú de navegación" data-i18n-aria="nav.menuToggle">☰</button>
      </div>
    </div>

    <nav id="rc-mobile-nav" class="mobile-nav" aria-label="Menú de navegación móvil" data-i18n-aria="nav.mobileAria" hidden>
      <div class="mobile-nav__list">
        <a class="nav-link" href="{rel_root}index.html" data-i18n="nav.calculator">Calculadora</a>
        <a class="nav-link" href="{rel_root}proyeccion.html" data-i18n="nav.projection">Historial y Proyección X</a>
      </div>
    </nav>
  </header>"""


def build_pair_faqs(from_code: str, to_code: str, eff_rate: float, inv_rate: float) -> list[tuple[str, str]]:
    involves_ves = from_code == "VES" or to_code == "VES"
    ref_note = (
        "En pares con bolívar venezolano (VES), RateCents permite elegir entre referencia oficial BCV, referencia de mercado/intermediación (P2P) o promedio referencial directamente en la calculadora en vivo."
        if involves_ves
        else f"RateCents consulta tasas globales de referencia para el corredor {from_code}/{to_code} con caché TTL en cliente y degradación offline segura."
    )
    return [
        (
            f"¿Cuánto equivale 1 {from_code} en {to_code}?",
            f"Como punto de partida estático, 1 {from_code} equivale aproximadamente a {eff_rate:,.4f} {to_code} (inversa: 1 {to_code} = {inv_rate:,.4f} {from_code}). Abre la calculadora interactiva para obtener la cotización actualizada en tiempo real.",
        ),
        (
            f"¿Cómo se actualiza la tasa de cambio de {from_code} a {to_code} en RateCents?",
            ref_note,
        ),
        (
            f"¿Puedo convertir montos rápidos y compartir el resumen de {from_code} a {to_code}?",
            f"Sí. En la calculadora principal dispones de botones de 1 toque (10, 20, 50, 100 y 500), inversión instantánea {from_code} ↔ {to_code} y copia limpia del resumen al portapapeles.",
        ),
        (
            f"¿Estas equivalencias de {from_code} a {to_code} constituyen asesoría financiera?",
            "No. Todas las tablas y conversiones son estrictamente informativas y referenciales; no constituyen asesoría financiera ni garantía de tasa de liquidación bancaria o cambiaria.",
        ),
    ]


def build_json_ld(
    base_url: str,
    brand_name: str,
    canonical_url: str,
    title: str,
    description: str,
    section_label: str,
    date_iso: str,
    faqs: list[tuple[str, str]] | None = None,
) -> str:
    graph_nodes: list[dict] = [
        {
            "@type": "TechArticle",
            "headline": title,
            "description": description,
            "datePublished": date_iso,
            "dateModified": date_iso,
            "inLanguage": "es",
            "url": canonical_url,
            "publisher": {"@type": "Organization", "name": brand_name, "url": base_url},
        },
        {
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": brand_name, "item": f"{base_url}/"},
                {"@type": "ListItem", "position": 2, "name": section_label, "item": canonical_url},
            ],
        },
    ]
    if faqs:
        graph_nodes.append(
            {
                "@type": "FAQPage",
                "mainEntity": [
                    {
                        "@type": "Question",
                        "name": q,
                        "acceptedAnswer": {"@type": "Answer", "text": a},
                    }
                    for q, a in faqs
                ],
            }
        )
    graph = {
        "@context": "https://schema.org",
        "@graph": graph_nodes,
    }
    return json.dumps(graph, ensure_ascii=False, separators=(",", ":"))


def render_pair_page(
    slug: str,
    from_code: str,
    to_code: str,
    title_label: str,
    currencies_by_code: dict[str, dict],
    cfg: dict,
    csp_policy: str,
    build_date: str,
) -> str:
    base_url = resolve_canonical_base_url(cfg)
    brand_name = str(cfg.get("brand", {}).get("workingName") or "RateCents")
    canonical_url = f"{base_url}/pares/{slug}/"
    og_image = f"{base_url}/assets/brand/og-default.png"
    title = f"Convertir {from_code} a {to_code} — {brand_name}"
    description = (
        f"Tabla de referencia rápida y calculadora bidireccional para convertir {title_label} "
        f"con precisión al centavo y trazabilidad de fuente."
    )

    from_rate = float(currencies_by_code[from_code]["usdFallbackRate"])
    to_rate = float(currencies_by_code[to_code]["usdFallbackRate"])
    eff_rate = to_rate / from_rate
    inv_rate = from_rate / to_rate

    rows_html = []
    for amt in REFERENCE_AMOUNTS:
        converted = amt * eff_rate
        inv_converted = amt * inv_rate
        rows_html.append(
            f"              <tr><td>{amt:,} {from_code}</td><td>{converted:,.2f} {to_code}</td><td>{amt:,} {to_code}</td><td>{inv_converted:,.2f} {from_code}</td></tr>"
        )
    table_rows = "\n".join(rows_html)

    faqs = build_pair_faqs(from_code, to_code, eff_rate, inv_rate)
    faq_items_html = "\n".join(
        f"""        <details class="faq-item">
          <summary class="faq-item__q">{html.escape(q)}</summary>
          <p class="faq-item__a">{html.escape(a)}</p>
        </details>"""
        for q, a in faqs
    )

    json_ld = build_json_ld(
        base_url,
        brand_name,
        canonical_url,
        title,
        description,
        f"{from_code} / {to_code}",
        build_date,
        faqs=faqs,
    )
    hreflangs = build_hreflang_links(canonical_url)
    header_html = build_header_html(brand_name, "brand.badgeCalc", "Precisión al centavo", "../../")
    disclaimer = html.escape(str(cfg["projection"]["disclaimer"]))

    return f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="{csp_policy.replace('"', '&quot;')}">
  <meta name="description" content="{html.escape(description, quote=True)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="{html.escape(canonical_url, quote=True)}">
{hreflangs}
  <meta property="og:type" content="article">
  <meta property="og:url" content="{html.escape(canonical_url, quote=True)}">
  <meta property="og:title" content="{html.escape(title, quote=True)}">
  <meta property="og:description" content="{html.escape(description, quote=True)}">
  <meta property="og:image" content="{html.escape(og_image, quote=True)}">
  <link rel="icon" type="image/svg+xml" href="../../assets/brand/favicon.svg">
  <link rel="icon" href="../../assets/brand/favicon.ico" sizes="any">
  <link rel="apple-touch-icon" href="../../assets/brand/apple-touch-icon.png">
  <title>{html.escape(title)}</title>
  <link rel="stylesheet" href="../../src/styles/tokens.css">
  <link rel="stylesheet" href="../../src/styles/base.css">
  <link rel="stylesheet" href="../../src/styles/components.css">
  <script type="application/ld+json">{json_ld}</script>
</head>
<body>
  <a class="skip-link" href="#main-content" data-i18n="skip.main">Saltar al contenido principal</a>

{header_html}

  <main id="main-content" class="container main-stack">
    <article class="panel">
      <header class="panel-head">
        <div>
          <p class="eyebrow">{from_code} → {to_code} · Referencia rápida</p>
          <h1 class="page-title">{html.escape(title_label)}</h1>
        </div>
        <a class="btn btn--primary" href="../../index.html?from={from_code}&amp;to={to_code}">Abrir en calculadora en vivo</a>
      </header>

      <p class="summary-body">Tasa base de referencia estática: <strong>1 {from_code} = {eff_rate:,.4f} {to_code}</strong> (inversa: <strong>1 {to_code} = {inv_rate:,.4f} {from_code}</strong>). Los valores de esta tabla son referenciales; abre la calculadora interactiva para actualizar la tasa en tiempo real o proyectar escenarios a fecha futura X.</p>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th scope="col">Directa ({from_code})</th>
              <th scope="col">Equivalente ({to_code})</th>
              <th scope="col">Inversa ({to_code})</th>
              <th scope="col">Equivalente ({from_code})</th>
            </tr>
          </thead>
          <tbody>
{table_rows}
          </tbody>
        </table>
      </div>

      <section class="faq-section" aria-labelledby="faq-heading">
        <h2 id="faq-heading" class="section-title">Preguntas frecuentes sobre {from_code} a {to_code}</h2>
        <div class="faq-list">
{faq_items_html}
        </div>
      </section>

      <p class="disclaimer-box" role="note" data-i18n="proj.disclaimer">{disclaimer}</p>
    </article>
  </main>

  <footer id="network-footer" class="network-footer" aria-label="Ecosistema JW Solutions" data-i18n-aria="footer.aria"></footer>

  <script type="module" src="../../src/js/post-page.js"></script>
</body>
</html>
"""


def validate_post_source(post: dict) -> list[str]:
    errors: list[str] = []
    if not isinstance(post, dict):
        return ["Fuente de post invalida."]
    slug = str(post.get("slug") or "")
    if not SLUG_RE.match(slug):
        errors.append(f"Slug invalido: {slug}")
    if slug in EXCLUDED_SLUGS:
        errors.append(f"Slug prohibido: {slug}")
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(post.get("date") or "")):
        errors.append("Fecha invalida (esperado YYYY-MM-DD).")
    for field in ("title", "description", "tag"):
        if not isinstance(post.get(field), str) or not post[field].strip():
            errors.append(f"Falta {field}.")
    body = post.get("body")
    if not isinstance(body, list) or not body:
        errors.append("body debe contener al menos una seccion.")
    serialized = json.dumps(post, ensure_ascii=False)
    for pat in SECRET_OR_PII_PATTERNS:
        if pat.search(serialized):
            errors.append("Detectado posible secreto o PII en el contenido del articulo.")
            break
    return errors


def render_related_posts_html(current_slug: str, all_posts: list[dict], out_dir: str, base_url: str) -> str:
    others = [p for p in all_posts if p.get("slug") != current_slug]
    if not others:
        return ""
    cards: list[str] = []
    for item in others:
        slug = str(item["slug"])
        canonical = f"{base_url}/{out_dir}/{slug}/"
        cards.append(
            f"""        <article class="guide-card">
          <p class="eyebrow">{html.escape(str(item.get("tag") or "Guía"))} · {html.escape(str(item.get("date") or ""))}</p>
          <h3 class="guide-card__title">{html.escape(str(item["title"]))}</h3>
          <p class="muted-note">{html.escape(str(item["description"]))}</p>
          <a class="guide-card__link" href="{html.escape(canonical, quote=True)}" data-i18n="guides.readMore">Leer guía →</a>
        </article>"""
        )
    cards_html = "\n".join(cards)
    return f"""    <section class="panel" aria-labelledby="related-posts-heading">
      <div class="panel-head">
        <div>
          <p class="eyebrow" data-i18n="posts.relatedEyebrow">Continuar leyendo</p>
          <h2 id="related-posts-heading" class="section-title" data-i18n="posts.relatedHeading">Más guías y análisis publicados</h2>
        </div>
      </div>
      <div class="guides-list">
{cards_html}
      </div>
    </section>"""


def render_post_page(post: dict, cfg: dict, csp_policy: str, all_posts: list[dict] | None = None) -> str:
    base_url = resolve_canonical_base_url(cfg)
    brand_name = str(cfg.get("brand", {}).get("workingName") or "RateCents")
    out_dir = str(cfg.get("posts", {}).get("outputDir") or "posts").strip("/")
    canonical_url = f"{base_url}/{out_dir}/{post['slug']}/"
    og_image = f"{base_url}/assets/brand/og-default.png"

    body_parts: list[str] = []
    for sec in post["body"]:
        if sec.get("h"):
            body_parts.append(f"        <h2>{html.escape(sec['h'])}</h2>")
        for p in sec.get("p") or []:
            body_parts.append(f"        <p>{html.escape(p)}</p>")
        if sec.get("ul"):
            items = "".join(f"<li>{html.escape(li)}</li>" for li in sec["ul"])
            body_parts.append(f"        <ul>{items}</ul>")
    body_html = "\n".join(body_parts)

    json_ld = build_json_ld(
        base_url,
        brand_name,
        canonical_url,
        post["title"],
        post["description"],
        post["tag"],
        post["date"],
    )
    hreflangs = build_hreflang_links(canonical_url)
    header_html = build_header_html(brand_name, "brand.badgePosts", "Guías", "../../")
    related_html = render_related_posts_html(post["slug"], all_posts or [], out_dir, base_url)

    return f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="{csp_policy.replace('"', '&quot;')}">
  <meta name="description" content="{html.escape(post['description'], quote=True)}">
  <meta name="robots" content="index, follow">
  <meta property="og:type" content="article">
  <meta property="og:title" content="{html.escape(post['title'], quote=True)}">
  <meta property="og:description" content="{html.escape(post['description'], quote=True)}">
  <meta property="og:url" content="{html.escape(canonical_url, quote=True)}">
  <meta property="og:image" content="{html.escape(og_image, quote=True)}">
  <link rel="canonical" href="{html.escape(canonical_url, quote=True)}">
{hreflangs}
  <link rel="alternate" type="application/rss+xml" title="{html.escape(brand_name, quote=True)} RSS" href="../../feed.xml">
  <link rel="alternate" type="application/feed+json" title="{html.escape(brand_name, quote=True)} JSON Feed" href="../../feed.json">
  <link rel="icon" type="image/svg+xml" href="../../assets/brand/favicon.svg">
  <link rel="icon" href="../../assets/brand/favicon.ico" sizes="any">
  <link rel="apple-touch-icon" href="../../assets/brand/apple-touch-icon.png">
  <title>{html.escape(post['title'])} — {html.escape(brand_name)}</title>
  <link rel="stylesheet" href="../../src/styles/tokens.css">
  <link rel="stylesheet" href="../../src/styles/base.css">
  <link rel="stylesheet" href="../../src/styles/components.css">
  <script type="application/ld+json">{json_ld}</script>
</head>
<body>
  <a class="skip-link" href="#main-content" data-i18n="skip.main">Saltar al contenido principal</a>

{header_html}

  <main id="main-content" class="container main-stack">
    <nav class="post-backbar" aria-label="Navegación rápida">
      <a class="btn btn--secondary btn--compact" href="../../index.html" data-i18n="posts.backToCalc">← Volver a la calculadora RateCents</a>
      <a class="btn btn--secondary btn--compact" href="../../proyeccion.html" data-i18n="nav.projection">Historial y Proyección X</a>
    </nav>
    <article class="panel">
      <header class="panel-head">
        <div>
          <p class="eyebrow">{html.escape(post['tag'])} · {html.escape(post['date'])}</p>
          <h1 class="page-title">{html.escape(post['title'])}</h1>
        </div>
      </header>
      <div class="narrative-card">
{body_html}
      </div>
      <p class="disclaimer-box" role="note" data-i18n="proj.disclaimer">Contenido informativo y educativo del ecosistema JW Solutions. No constituye asesoria financiera.</p>
    </article>
{related_html}
  </main>

  <footer id="network-footer" class="network-footer" aria-label="Ecosistema JW Solutions" data-i18n-aria="footer.aria"></footer>

  <script type="module" src="../../src/js/post-page.js"></script>
</body>
</html>
"""


def atomic_write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(f".{os.getpid()}.tmp")
    tmp_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp_path, path)


def update_manifest_idempotent(manifest_path: Path, post: dict, canonical_url: str) -> None:
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    else:
        manifest = {"version": 1, "project": "RateCents", "posts": []}

    slug = post["slug"]
    date_iso = post["date"]
    existing = next((p for p in manifest["posts"] if p.get("slug") == slug), None)
    if existing:
        if existing.get("canonical_url") != canonical_url:
            existing["canonical_url"] = canonical_url
            atomic_write_json(manifest_path, manifest)
        return

    manifest["posts"].append(
        {
            "slug": slug,
            "status": "COMPILED",
            "published_at": f"{date_iso}T14:00:00Z",
            "canonical_url": canonical_url,
            "project_ref": post.get("project_ref") or "JW Solutions",
            "event_id": f"rc-post-{date_iso.replace('-', '')}-{slug}",
        }
    )
    atomic_write_json(manifest_path, manifest)


def build_sitemap_xml(urls: list[tuple[str, str]]) -> str:
    entries = []
    for loc, lastmod in urls:
        entries.append(
            f"  <url>\n    <loc>{html.escape(loc)}</loc>\n    <lastmod>{html.escape(lastmod)}</lastmod>\n  </url>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(entries)
        + "\n</urlset>\n"
    )


def build_robots_txt(base_url: str) -> str:
    return f"User-agent: *\nAllow: /\n\nSitemap: {base_url}/sitemap.xml\n"


def build_rss_feed_xml(base_url: str, brand_name: str, posts: list[dict], out_dir: str, build_date: str) -> str:
    items_xml: list[str] = []
    for post in sorted(posts, key=lambda p: (str(p.get("date") or ""), str(p.get("slug") or "")), reverse=True):
        link = f"{base_url}/{out_dir}/{post['slug']}/"
        items_xml.append(
            f"""    <item>
      <title>{html.escape(str(post["title"]))}</title>
      <link>{html.escape(link)}</link>
      <guid isPermaLink="true">{html.escape(link)}</guid>
      <pubDate>{html.escape(str(post["date"]))}T14:00:00Z</pubDate>
      <category>{html.escape(str(post["tag"]))}</category>
      <description>{html.escape(str(post["description"]))}</description>
    </item>"""
        )
    for slug, from_code, to_code, label in PRIORITY_PAIRS[:6]:
        link = f"{base_url}/pares/{slug}/"
        items_xml.append(
            f"""    <item>
      <title>{html.escape(f"Convertir {from_code} a {to_code} — {brand_name}")}</title>
      <link>{html.escape(link)}</link>
      <guid isPermaLink="true">{html.escape(link)}</guid>
      <pubDate>{html.escape(build_date)}T14:00:00Z</pubDate>
      <category>Corredores</category>
      <description>{html.escape(f"Tabla de referencia rápida y calculadora bidireccional para {label}.")}</description>
    </item>"""
        )
    items_block = "\n".join(items_xml)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>{html.escape(brand_name)} — Guías y Corredores Cambiarios</title>
    <link>{html.escape(base_url)}/</link>
    <description>Guías de tesorería multimoneda y corredores cambiarios de referencia de {html.escape(brand_name)}.</description>
    <language>es</language>
    <atom:link href="{html.escape(base_url)}/feed.xml" rel="self" type="application/rss+xml"/>
{items_block}
  </channel>
</rss>
"""


def build_json_feed(base_url: str, brand_name: str, posts: list[dict], out_dir: str, build_date: str) -> dict:
    items: list[dict] = []
    for post in sorted(posts, key=lambda p: (str(p.get("date") or ""), str(p.get("slug") or "")), reverse=True):
        link = f"{base_url}/{out_dir}/{post['slug']}/"
        items.append(
            {
                "id": link,
                "url": link,
                "title": post["title"],
                "summary": post["description"],
                "date_published": f"{post['date']}T14:00:00Z",
                "tags": [post["tag"]],
                "language": "es",
            }
        )
    for slug, from_code, to_code, label in PRIORITY_PAIRS[:6]:
        link = f"{base_url}/pares/{slug}/"
        items.append(
            {
                "id": link,
                "url": link,
                "title": f"Convertir {from_code} a {to_code} — {brand_name}",
                "summary": f"Tabla de referencia rápida y calculadora bidireccional para {label}.",
                "date_published": f"{build_date}T14:00:00Z",
                "tags": ["Corredores", from_code, to_code],
                "language": "es",
            }
        )
    return {
        "version": "https://jsonfeed.org/version/1.1",
        "title": f"{brand_name} — Guías y Corredores Cambiarios",
        "home_page_url": f"{base_url}/",
        "feed_url": f"{base_url}/feed.json",
        "language": "es",
        "items": items,
    }


def build_all(root_dir: Path = ROOT) -> dict[str, int]:
    cfg = json.loads((root_dir / "site.config.json").read_text(encoding="utf-8"))
    base_url = resolve_canonical_base_url(cfg)
    brand_name = str(cfg.get("brand", {}).get("workingName") or "RateCents")
    csp_policy = extract_csp_from_headers(root_dir)

    currencies_by_code = {c["code"]: c for c in cfg["markets"]["currencies"] if c.get("enabled", True)}
    posts_dir = root_dir / "content" / "posts"
    post_files = sorted(posts_dir.glob("*.json")) if posts_dir.exists() else []

    loaded_posts: list[dict] = []
    for pf in post_files:
        post = json.loads(pf.read_text(encoding="utf-8"))
        errors = validate_post_source(post)
        if errors:
            raise ValueError(f"{pf.name}: {' | '.join(errors)}")
        loaded_posts.append(post)

    post_dates = []
    compiled_posts: list[tuple[str, str]] = []
    manifest_path = root_dir / "content" / "posts-manifest.json"
    out_posts_dir = str(cfg.get("posts", {}).get("outputDir") or "posts").strip("/")

    for post in loaded_posts:
        rendered = render_post_page(post, cfg, csp_policy, all_posts=loaded_posts)
        out_file = root_dir / out_posts_dir / post["slug"] / "index.html"
        out_file.parent.mkdir(parents=True, exist_ok=True)
        out_file.write_text(rendered, encoding="utf-8")
        canonical = f"{base_url}/{out_posts_dir}/{post['slug']}/"
        update_manifest_idempotent(manifest_path, post, canonical)
        compiled_posts.append((canonical, post["date"]))
        post_dates.append(post["date"])

    build_date = max(post_dates) if post_dates else "2026-12-05"

    compiled_pairs: list[tuple[str, str]] = []
    for slug, from_code, to_code, label in PRIORITY_PAIRS:
        if from_code not in currencies_by_code or to_code not in currencies_by_code:
            continue
        rendered = render_pair_page(slug, from_code, to_code, label, currencies_by_code, cfg, csp_policy, build_date)
        out_file = root_dir / "pares" / slug / "index.html"
        out_file.parent.mkdir(parents=True, exist_ok=True)
        out_file.write_text(rendered, encoding="utf-8")
        compiled_pairs.append((f"{base_url}/pares/{slug}/", build_date))

    sitemap_urls: list[tuple[str, str]] = [
        (f"{base_url}/", build_date),
        (f"{base_url}/proyeccion.html", build_date),
        *compiled_pairs,
        *compiled_posts,
    ]
    (root_dir / "sitemap.xml").write_text(build_sitemap_xml(sitemap_urls), encoding="utf-8")
    (root_dir / "robots.txt").write_text(build_robots_txt(base_url), encoding="utf-8")
    (root_dir / "feed.xml").write_text(
        build_rss_feed_xml(base_url, brand_name, loaded_posts, out_posts_dir, build_date),
        encoding="utf-8",
    )
    atomic_write_json(
        root_dir / "feed.json",
        build_json_feed(base_url, brand_name, loaded_posts, out_posts_dir, build_date),
    )

    return {
        "pairs": len(compiled_pairs),
        "posts": len(compiled_posts),
        "sitemap_urls": len(sitemap_urls),
    }


def main() -> int:
    stats = build_all()
    print(
        f"STATIC BUILD OK | pares={stats['pairs']} | posts={stats['posts']} | sitemap_urls={stats['sitemap_urls']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
