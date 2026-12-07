"""Pruebas de cumplimiento de seguridad, aislamiento, CSP unica y presupuestos v2.1 para RateCents.

Compatible tanto con `pytest` como con `python -m unittest`.
"""

import json
import re
import subprocess
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _extract_headers_csp(headers_path: Path) -> str:
    text = headers_path.read_text(encoding="utf-8")
    m = re.search(r"^\s*Content-Security-Policy:\s*(.+)$", text, re.MULTILINE)
    if not m:
        raise AssertionError("No se encontro Content-Security-Policy en _headers")
    return m.group(1).strip()


def _strip_frame_ancestors(csp: str) -> str:
    return re.sub(r";\s*frame-ancestors\s+[^;]+", "", csp).strip().rstrip(";")


def _extract_meta_csp(html_path: Path) -> str:
    text = html_path.read_text(encoding="utf-8")
    m = re.search(
        r'<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"',
        text,
        re.IGNORECASE,
    )
    if not m:
        raise AssertionError(f"No se encontro meta CSP en {html_path}")
    return m.group(1).strip()


class TestRateCentsComplianceV21(unittest.TestCase):
    def test_site_config_valid_flags_and_locales(self) -> None:
        cfg_path = ROOT / "site.config.json"
        self.assertTrue(cfg_path.exists(), "Debe existir site.config.json")
        cfg = json.loads(cfg_path.read_text(encoding="utf-8"))

        self.assertNotIn("projectId", cfg, "No debe exponerse projectId interno en site.config.json")
        self.assertEqual(cfg["environment"], "production")
        self.assertEqual(cfg["brand"]["workingName"], "RateCents")
        self.assertEqual(cfg["brand"]["brandGateStatus"], "APPROVED_SUBDOMAIN")
        self.assertEqual(cfg["brand"]["domain"], "ratecents.jw-solutions.com")
        self.assertEqual(cfg["brand"]["canonicalBaseUrl"], "https://ratecents.jw-solutions.com")
        self.assertEqual(
            cfg["brand"]["supportedLocales"],
            ["es", "en", "pt-BR", "pt-PT", "fr", "de", "it"],
        )
        self.assertEqual(cfg["cache"]["storagePrefix"], "rc_rates_cache_v1")
        self.assertEqual(cfg["securityAndCompliance"]["maxInputBytesUtf8"], 16384)
        self.assertTrue(cfg["ecosystemLinks"]["p013SelfActive"])
        self.assertTrue(cfg["ecosystemLinks"]["outboundToP013Enabled"])
        self.assertTrue((ROOT / "_headers").exists(), "Debe existir _headers en raiz")

        excluded_sections = set(cfg["securityAndCompliance"]["excludedSections"])
        self.assertIn("tasas-de-cambio-bcv-hoy", excluded_sections)
        self.assertIn("comision-para-retiro-de-dolares-en-bancos", excluded_sections)

        ids = [item.get("id") for item in cfg["ecosystemLinks"]["networkItems"]]
        self.assertEqual(ids, ["jw-solutions", "codelabstudio", "code-formatter", "ratecents"])
        self.assertEqual(cfg["ecosystemLinks"]["networkItems"][-1]["name"], "RateCents")
        self.assertTrue(cfg["ecosystemLinks"]["networkItems"][-1]["current"])

    def test_csp_exact_parity_across_headers_and_all_html(self) -> None:
        headers_text = (ROOT / "_headers").read_text(encoding="utf-8")
        headers_csp = _extract_headers_csp(ROOT / "_headers")
        base_csp = _strip_frame_ancestors(headers_csp)
        self.assertNotIn("unsafe-inline", headers_csp)
        self.assertIn("https://api.jw-solutions.com", headers_csp)
        self.assertIn("https://ve.dolarapi.com", headers_csp)
        self.assertIn("https://open.er-api.com", headers_csp)
        self.assertIn("https://www.google-analytics.com", headers_csp)
        self.assertIn("https://region1.google-analytics.com", headers_csp)
        self.assertIn("font-src 'self'", headers_csp)
        self.assertIn("object-src 'none'", headers_csp)
        self.assertIn("worker-src 'self'", headers_csp)
        self.assertIn("manifest-src 'self'", headers_csp)
        self.assertIn("frame-ancestors 'none'", headers_csp)

        # Regla dedicada para /widget.html con frame-ancestors *
        self.assertRegex(
            headers_text,
            r"/widget\.html\s+Content-Security-Policy:\s*[^\n]*frame-ancestors \*",
            "Falta regla frame-ancestors * exclusiva para /widget.html en _headers",
        )
        self.assertIn("! X-Frame-Options", headers_text)

        html_files = (
            list(ROOT.glob("*.html"))
            + list((ROOT / "pares").rglob("*.html"))
            + list((ROOT / "posts").rglob("*.html"))
        )
        self.assertGreaterEqual(len(html_files), 25)
        for html_path in html_files:
            self.assertEqual(
                _extract_meta_csp(html_path),
                base_csp,
                f"Desalineacion de CSP en {html_path}",
            )

    def test_modular_css_and_zero_legacy_main_css(self) -> None:
        self.assertFalse((ROOT / "src" / "styles" / "main.css").exists(), "main.css debe estar eliminado")
        for rel in [
            "src/styles/tokens.css",
            "src/styles/base.css",
            "src/styles/components.css",
            "src/js/dom-safe.js",
        ]:
            self.assertTrue((ROOT / rel).exists(), f"Falta archivo modular obligatorio: {rel}")

        base_css = (ROOT / "src" / "styles" / "base.css").read_text(encoding="utf-8")
        self.assertIn("[hidden]", base_css)
        self.assertIn("display: none !important;", base_css)
        self.assertIn(".nav-user-badge:empty", base_css)

        tokens_css = (ROOT / "src" / "styles" / "tokens.css").read_text(encoding="utf-8")
        for tok in ["--rc-bg: #0b0f14", "--rc-surface: #101820", "--rc-emerald: #34d399", '[data-theme="light"]']:
            self.assertIn(tok, tokens_css.lower())

        for html_path in [ROOT / "index.html", ROOT / "proyeccion.html", ROOT / "content" / "templates" / "post.template.html"]:
            text = html_path.read_text(encoding="utf-8")
            self.assertNotIn("main.css", text)
            idx_t = text.find("tokens.css")
            idx_b = text.find("base.css")
            idx_c = text.find("components.css")
            self.assertTrue(0 <= idx_t < idx_b < idx_c, f"Orden CSS modular invalido en {html_path}")

    def test_zero_internal_codes_outside_docs(self) -> None:
        code_re = re.compile(r"\bP0\d{2}\b", re.IGNORECASE)
        scan_files = (
            [
                ROOT / "index.html",
                ROOT / "proyeccion.html",
                ROOT / "widget.html",
                ROOT / "manifest.webmanifest",
                ROOT / "sw.js",
                ROOT / "site.config.json",
                ROOT / "_headers",
                ROOT / "sitemap.xml",
                ROOT / "robots.txt",
                ROOT / "feed.xml",
                ROOT / "feed.json",
            ]
            + list((ROOT / "src").rglob("*"))
            + list((ROOT / "content").rglob("*"))
            + list((ROOT / "data").rglob("*"))
            + list((ROOT / "pares").rglob("*"))
            + list((ROOT / "posts").rglob("*"))
            + list((ROOT / "scripts").rglob("*"))
            + list((ROOT / "assets").rglob("*.svg"))
        )
        for path in scan_files:
            if not path.is_file():
                continue
            text = path.read_text(encoding="utf-8")
            self.assertIsNone(code_re.search(text), f"Codigo interno filtrado en {path}")

    def test_zero_unsafe_innerhtml_and_zero_inline_styles(self) -> None:
        html_files = (
            list(ROOT.glob("*.html"))
            + list((ROOT / "content" / "templates").glob("*.html"))
            + list((ROOT / "pares").rglob("*.html"))
            + list((ROOT / "posts").rglob("*.html"))
        )
        js_files = [ROOT / "sw.js"] + list((ROOT / "src").rglob("*.js")) + list((ROOT / "scripts").glob("*.js"))

        inline_style_re = re.compile(r'\bstyle\s*=\s*["\']', re.IGNORECASE)
        for path in html_files:
            content = path.read_text(encoding="utf-8")
            self.assertIsNone(inline_style_re.search(content), f"Estilo inline prohibido en {path}")

        forbidden_js_re = re.compile(r"\.innerHTML\b|insertAdjacentHTML\b|\.outerHTML\b|document\.write\s*\(|\.style\.")
        for path in js_files:
            content = path.read_text(encoding="utf-8")
            self.assertIsNone(forbidden_js_re.search(content), f"Patron inseguro o estilo inline en {path}")

    def test_compiled_posts_have_canonical_and_clean_markup(self) -> None:
        manifest = json.loads((ROOT / "content" / "posts-manifest.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(manifest["posts"]), 2)
        for entry in manifest["posts"]:
            slug = entry["slug"]
            post_html = ROOT / "posts" / slug / "index.html"
            self.assertTrue(post_html.exists(), f"Falta HTML compilado para {slug}")
            html = post_html.read_text(encoding="utf-8")
            self.assertIn(f'<link rel="canonical" href="{entry["canonical_url"]}">', html)
            self.assertIn("No constituye asesoria financiera", html)
            self.assertNotIn("{{", html)

    def test_static_budgets_v21_four_levels(self) -> None:
        home_files = [
            ROOT / "index.html",
            ROOT / "site.config.json",
            ROOT / "src" / "styles" / "tokens.css",
            ROOT / "src" / "styles" / "base.css",
            ROOT / "src" / "styles" / "components.css",
            ROOT / "src" / "styles" / "seasonal-ambient.css",
            ROOT / "src" / "config" / "site-config.js",
            ROOT / "src" / "js" / "dom-safe.js",
            ROOT / "src" / "js" / "ui-shell.js",
            ROOT / "src" / "js" / "disclosure.js",
            ROOT / "src" / "js" / "i18n.js",
            ROOT / "src" / "js" / "locale-context.js",
            ROOT / "src" / "js" / "api-client.js",
            ROOT / "src" / "js" / "modal-dialog.js",
            ROOT / "src" / "js" / "pro-funnel.js",
            ROOT / "src" / "js" / "app.js",
            ROOT / "src" / "js" / "rates-service.js",
            ROOT / "src" / "js" / "cache-manager.js",
            ROOT / "src" / "js" / "calculator-engine.js",
            ROOT / "src" / "js" / "projection-engine.js",
            ROOT / "src" / "js" / "projection-narrative.js",
            ROOT / "src" / "js" / "svg-chart.js",
            ROOT / "src" / "js" / "network-footer.js",
            ROOT / "src" / "js" / "ga4-consent.js",
            ROOT / "src" / "js" / "seasonal-ambient.js",
            ROOT / "assets" / "brand" / "wordmark.svg",
            ROOT / "assets" / "brand" / "favicon.svg",
        ]
        home_bytes = sum(p.stat().st_size for p in home_files)
        self.assertLess(home_bytes, 250 * 1024, f"Portada excede 250 KB: {home_bytes}")

        i18n_files = list((ROOT / "data" / "i18n").glob("*.json"))
        self.assertEqual(len(i18n_files), 6, "Deben existir exactamente 6 paquetes i18n lazy")
        for lang_file in i18n_files:
            self.assertLess(lang_file.stat().st_size, 86 * 1024, f"Diccionario {lang_file.name} excede 86 KB")

        base_disk = (
            [
                ROOT / "index.html",
                ROOT / "proyeccion.html",
                ROOT / "widget.html",
                ROOT / "manifest.webmanifest",
                ROOT / "sw.js",
                ROOT / "site.config.json",
                ROOT / "_headers",
                ROOT / "sitemap.xml",
                ROOT / "robots.txt",
                ROOT / "feed.xml",
                ROOT / "feed.json",
            ]
            + [p for p in (ROOT / "src").rglob("*") if p.is_file()]
            + [p for p in (ROOT / "assets").rglob("*") if p.is_file()]
            + [p for p in (ROOT / "pares").rglob("*") if p.is_file()]
            + [p for p in (ROOT / "posts").rglob("*") if p.is_file()]
        )
        base_bytes = sum(p.stat().st_size for p in base_disk)
        self.assertLess(base_bytes, 700 * 1024, f"Base en disco excede 700 KB: {base_bytes}")

        total_bytes = (
            base_bytes
            + sum(p.stat().st_size for p in (ROOT / "content").rglob("*") if p.is_file())
            + sum(p.stat().st_size for p in (ROOT / "data").rglob("*") if p.is_file())
        )
        self.assertLess(total_bytes, 1180 * 1024, f"Paquete total excede 1180 KB: {total_bytes}")

    def test_header_7_locales_mobile_nav_and_disclosures_collapsed(self) -> None:
        expected_langs = ["es", "en", "pt-BR", "pt-PT", "fr", "de", "it"]
        html_views = [
            ROOT / "index.html",
            ROOT / "proyeccion.html",
            ROOT / "content" / "templates" / "post.template.html",
        ] + list((ROOT / "posts").rglob("*.html"))

        for html_path in html_views:
            text = html_path.read_text(encoding="utf-8")
            self.assertIn('id="rc-ui-lang"', text, f"Falta selector #rc-ui-lang en {html_path}")
            for code in expected_langs:
                self.assertIn(f'<option value="{code}">', text, f"Falta option {code} en {html_path}")
            self.assertRegex(
                text,
                r'<nav\s+id="rc-mobile-nav"[^>]*\bhidden\b',
                f"#rc-mobile-nav debe iniciar con hidden en {html_path}",
            )
            self.assertIn('aria-controls="rc-mobile-nav"', text, f"Falta boton menu movil en {html_path}")

        for interactive_view in [ROOT / "index.html", ROOT / "proyeccion.html"]:
            text = interactive_view.read_text(encoding="utf-8")
            targets = re.findall(r'data-disclosure-target="([^"]+)"', text)
            self.assertGreaterEqual(len(targets), 2, f"Faltan bloques disclosure en {interactive_view}")
            for target_id in targets:
                self.assertIn(f'aria-expanded="false" aria-controls="{target_id}"', text)
                self.assertRegex(
                    text,
                    rf'<div\s+id="{re.escape(target_id)}"[^>]*\bhidden\b',
                    f"Panel disclosure #{target_id} debe iniciar hidden en {interactive_view}",
                )

        i18n_dir = ROOT / "data" / "i18n"
        key_sets = {}
        for code in ["en", "pt-BR", "pt-PT", "fr", "de", "it"]:
            p = i18n_dir / f"{code}.json"
            self.assertTrue(p.exists(), f"Falta diccionario lazy {p}")
            data = json.loads(p.read_text(encoding="utf-8"))
            self.assertIsInstance(data, dict)
            self.assertGreater(len(data), 50)
            key_sets[code] = set(data.keys())
        ref_keys = key_sets["en"]
        for code, ks in key_sets.items():
            self.assertEqual(ks, ref_keys, f"Claves i18n desalineadas en {code}.json")

    def test_pro_funnel_dialog_and_api_client_security(self) -> None:
        api_js = (ROOT / "src" / "js" / "api-client.js").read_text(encoding="utf-8")
        self.assertIn("credentials: 'include'", api_js)
        self.assertIn("csrfTokenInMemory", api_js)
        self.assertNotIn("localStorage.setItem('csrf", api_js.lower())
        self.assertNotIn("sessionstorage", api_js.lower())

        for view in [ROOT / "index.html", ROOT / "proyeccion.html"]:
            text = view.read_text(encoding="utf-8")
            self.assertIn('<dialog id="rc-pro-dialog"', text, f"Falta <dialog id='rc-pro-dialog'> en {view}")
            for pass_code in ["30d", "90d", "365d"]:
                self.assertIn(f'data-pass-choice="{pass_code}"', text, f"Falta pase {pass_code} en {view}")
            self.assertIn('id="rc-start-trial-btn"', text, f"Falta boton Trial 7d en {view}")
            self.assertIn('data-dialog-close', text, f"Falta boton cierre accesible en {view}")

    def test_seo_8_hreflang_jsonld_sitemap_robots_indexnow_and_idempotence(self) -> None:
        # 1) Ejecutar build_static_pages.py 2 veces seguidas y validar idempotencia del manifiesto
        for _ in range(2):
            res = subprocess.run(
                [sys.executable, str(ROOT / "scripts" / "build_static_pages.py")],
                cwd=str(ROOT),
                capture_output=True,
                text=True,
                check=True,
            )
            self.assertIn("STATIC BUILD OK", res.stdout)

        manifest = json.loads((ROOT / "content" / "posts-manifest.json").read_text(encoding="utf-8"))
        slugs = [p["slug"] for p in manifest["posts"]]
        self.assertEqual(len(slugs), len(set(slugs)), "Duplicados detectados en posts-manifest.json")

        # 2) Validar existencia de 20 pares SEO, tabla de equivalencias, FAQPage JSON-LD y 24 URLs en sitemap.xml
        expected_pairs = [
            "usd-a-ves", "ves-a-usd", "eur-a-ves", "ves-a-eur",
            "cop-a-ves", "ves-a-cop", "clp-a-ves", "ves-a-clp",
            "pen-a-ves", "ves-a-pen", "eur-a-usd", "usd-a-eur",
            "usd-a-cop", "cop-a-usd", "usd-a-clp", "clp-a-usd",
            "usd-a-pen", "pen-a-usd", "clp-a-cop", "cop-a-clp",
        ]
        ld_re = re.compile(r'<script\s+type="application/ld\+json">(.+?)</script>', re.DOTALL)
        for pair_slug in expected_pairs:
            pair_path = ROOT / "pares" / pair_slug / "index.html"
            self.assertTrue(pair_path.exists(), f"Falta par SEO {pair_slug}")
            self.assertLess(pair_path.stat().st_size, 20 * 1024, f"Par SEO {pair_slug} excede 20 KB")
            pair_html = pair_path.read_text(encoding="utf-8")
            self.assertIn("Directa (", pair_html)
            self.assertIn("Inversa (", pair_html)
            for amt_lbl in ["1 ", "5 ", "10 ", "20 ", "50 ", "100 ", "500 ", "1,000 "]:
                self.assertIn(f"<td>{amt_lbl}", pair_html, f"Falta fila {amt_lbl} en {pair_slug}")
            m_ld = ld_re.search(pair_html)
            self.assertIsNotNone(m_ld, f"Falta JSON-LD en {pair_slug}")
            graph = json.loads(m_ld.group(1)).get("@graph", [])
            types = {node.get("@type") for node in graph}
            self.assertTrue({"TechArticle", "BreadcrumbList", "FAQPage"}.issubset(types), f"Falta FAQPage en {pair_slug}")

        self.assertTrue((ROOT / "sitemap.xml").exists())
        self.assertTrue((ROOT / "robots.txt").exists())
        self.assertTrue((ROOT / ".github" / "workflows" / "indexnow.yml").exists())
        self.assertFalse((ROOT / "scripts" / "build-posts.js").exists(), "Script legado build-posts.js debe retirarse")
        self.assertFalse((ROOT / "scripts" / "posts-manifest.js").exists(), "Script legado posts-manifest.js debe retirarse")

        robots_txt = (ROOT / "robots.txt").read_text(encoding="utf-8")
        self.assertIn("Sitemap: https://ratecents.jw-solutions.com/sitemap.xml", robots_txt)
        sitemap_xml = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
        self.assertEqual(len(re.findall(r"<loc>", sitemap_xml)), 24, "sitemap.xml debe contener exactamente 24 URLs")
        self.assertIn("https://ratecents.jw-solutions.com/pares/usd-a-ves/", sitemap_xml)
        self.assertIn("https://ratecents.jw-solutions.com/pares/cop-a-clp/", sitemap_xml)
        self.assertIn("https://ratecents.jw-solutions.com/posts/control-flujo-multimoneda-pymes/", sitemap_xml)

        # 3) Validar 8 hreflang y JSON-LD parseable en todas las vistas publicadas
        expected_hreflangs = ["x-default", "es", "en", "pt-BR", "pt-PT", "fr", "de", "it"]
        all_views = (
            [ROOT / "index.html", ROOT / "proyeccion.html"]
            + list((ROOT / "pares").rglob("*.html"))
            + list((ROOT / "posts").rglob("*.html"))
        )
        for view in all_views:
            text = view.read_text(encoding="utf-8")
            for hl in expected_hreflangs:
                self.assertIn(f'hreflang="{hl}"', text, f"Falta hreflang={hl} en {view}")
            m = ld_re.search(text)
            self.assertIsNotNone(m, f"Falta JSON-LD en {view}")
            parsed_ld = json.loads(m.group(1))
            self.assertEqual(parsed_ld.get("@context"), "https://schema.org")

    def test_brand_assets_v2_within_budgets_and_zero_exif(self) -> None:
        self.assertTrue((ROOT / "docs" / "MANUAL_MARCA_RATECENTS.md").exists())
        self.assertTrue((ROOT / "docs" / "ManualDeMarca.md").exists())

        budgets = {
            "assets/brand/favicon.svg": 2 * 1024,
            "assets/brand/favicon.ico": 4 * 1024,
            "assets/brand/wordmark.svg": 4 * 1024,
            "assets/brand/apple-touch-icon.png": 12 * 1024,
            "assets/brand/og-default.svg": 6 * 1024,
            "assets/brand/og-default.png": 65 * 1024,
            "assets/icons/currencies.svg": 6 * 1024,
        }
        for rel, max_bytes in budgets.items():
            path = ROOT / rel
            self.assertTrue(path.exists(), f"Falta activo de marca v2.0: {rel}")
            size = path.stat().st_size
            self.assertGreater(size, 0, f"Activo vacio: {rel}")
            self.assertLessEqual(size, max_bytes, f"Activo {rel} excede presupuesto ({size} > {max_bytes})")
            if path.suffix == ".svg":
                svg_text = path.read_text(encoding="utf-8")
                self.assertIn("viewBox=", svg_text, f"Falta viewBox en {rel}")
                self.assertNotIn("<script", svg_text.lower())
                self.assertNotIn("style=", svg_text.lower())
            if path.suffix == ".png":
                raw = path.read_bytes()
                self.assertNotIn(b"eXIf", raw, f"Metadato EXIF detectado en {rel}")
                self.assertNotIn(b"tEXt", raw, f"Metadato tEXt detectado en {rel}")

    def test_zero_broken_local_links_or_pii_in_views(self) -> None:
        view_files = (
            [ROOT / "index.html", ROOT / "proyeccion.html"]
            + list((ROOT / "pares").rglob("*.html"))
            + list((ROOT / "posts").rglob("*.html"))
        )
        attr_re = re.compile(r'\b(?:href|src)\s*=\s*"([^"]+)"', re.IGNORECASE)
        unresolved_re = re.compile(r"\{\{[A-Z0-9_]+\}\}")
        pii_patterns = [
            re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
            re.compile(r"\bsk-[0-9A-Za-z]{20,}\b"),
            re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
            re.compile(r"\b(?:V|E|J|G)-\d{6,9}\b"),
        ]
        for html_path in view_files:
            text = html_path.read_text(encoding="utf-8")
            self.assertIsNone(unresolved_re.search(text), f"Marcador sin resolver en {html_path}")
            for pii_re in pii_patterns:
                self.assertIsNone(pii_re.search(text), f"Posible PII en {html_path}")
            for target in attr_re.findall(text):
                if target.startswith(("http://", "https://", "#", "mailto:", "data:")):
                    continue
                clean_target = target.split("#")[0].split("?")[0]
                if not clean_target:
                    continue
                resolved = (html_path.parent / clean_target).resolve()
                self.assertTrue(resolved.exists(), f"Ruta local rota '{target}' en {html_path}")

    def test_ola5a_ux_chips_copy_spread_volatility_and_svg_interactive(self) -> None:
        index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        proj_html = (ROOT / "proyeccion.html").read_text(encoding="utf-8")
        svg_js = (ROOT / "src" / "js" / "svg-chart.js").read_text(encoding="utf-8")

        # 1) Chips de montos rapidos (10, 20, 50, 100, 500) en grupo accesible
        self.assertIn('class="quick-amounts" role="group"', index_html)
        for amount in ["10", "20", "50", "100", "500"]:
            self.assertIn(f'data-quick-amount="{amount}"', index_html)

        # 2) Boton directo Copiar resumen y region aria-live en portada
        self.assertIn('id="rc-copy-summary-btn"', index_html)
        self.assertIn('id="calc-copy-status"', index_html)
        self.assertIn('aria-live="polite"', index_html)

        # 3) Pildora contextual de brecha cambiaria (oculta por defecto con hidden)
        self.assertRegex(index_html, r'<span\s+id="calc-spread-pill"[^>]*\bhidden\b')

        # 4) Cero IDs duplicados en index.html y proyeccion.html
        for name, html in [("index.html", index_html), ("proyeccion.html", proj_html)]:
            ids = re.findall(r'\bid="([^"]+)"', html)
            self.assertEqual(len(ids), len(set(ids)), f"IDs duplicados detectados en {name}")

        # 5) Semaforo de volatilidad en proyeccion.html e interactividad accesible en svg-chart.js
        self.assertIn('id="proj-volatility-badge"', proj_html)
        self.assertIn("tabindex: '0'", svg_js)
        self.assertIn("chart-readout", svg_js)
        self.assertIn("aria-label", svg_js)

    def test_ola5b_widget_and_pwa_manifest_and_sw(self) -> None:
        # 1) Widget embebible ligero y generador iframe en index.html
        widget_html_path = ROOT / "widget.html"
        widget_js_path = ROOT / "src" / "js" / "widget-page.js"
        self.assertTrue(widget_html_path.exists(), "Falta widget.html")
        self.assertTrue(widget_js_path.exists(), "Falta src/js/widget-page.js")
        widget_html = widget_html_path.read_text(encoding="utf-8")
        self.assertIn('href="https://ratecents.jw-solutions.com/"', widget_html)
        self.assertIn('href="https://jw-solutions.com/"', widget_html)
        self.assertIn('rel="noopener noreferrer"', widget_html)
        self.assertNotIn('rel="noopener"', widget_html)
        self.assertNotIn("segubot", widget_html.lower())

        index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="widget-gen-panel"', index_html)
        self.assertIn('id="rc-widget-code"', index_html)
        self.assertIn('id="rc-copy-widget-btn"', index_html)
        self.assertIn('rel="manifest" href="./manifest.webmanifest"', index_html)

        proj_html = (ROOT / "proyeccion.html").read_text(encoding="utf-8")
        self.assertIn('rel="manifest" href="./manifest.webmanifest"', proj_html)

        # 2) manifest.webmanifest valido
        manifest_path = ROOT / "manifest.webmanifest"
        self.assertTrue(manifest_path.exists(), "Falta manifest.webmanifest")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        self.assertEqual(manifest.get("name"), "RateCents")
        self.assertEqual(manifest.get("short_name"), "RateCents")
        self.assertEqual(manifest.get("start_url"), "/?mode=compact")
        self.assertEqual(manifest.get("display"), "standalone")
        self.assertEqual(manifest.get("background_color"), "#0B0F14")
        self.assertEqual(manifest.get("theme_color"), "#101820")
        icon_srcs = {i.get("src") for i in manifest.get("icons", [])}
        self.assertIn("/assets/brand/apple-touch-icon.png", icon_srcs)
        self.assertIn("/assets/brand/favicon.svg", icon_srcs)

        # 3) sw.js versionado y Network-Only estricto para APIs externas
        sw_path = ROOT / "sw.js"
        self.assertTrue(sw_path.exists(), "Falta sw.js")
        sw_text = sw_path.read_text(encoding="utf-8")
        self.assertIn("ratecents-shell-v", sw_text)
        for host in ["ve.dolarapi.com", "open.er-api.com", "api.jw-solutions.com"]:
            self.assertIn(host, sw_text, f"sw.js debe excluir explicitamente {host} del cache")
        self.assertNotIn("segubot", sw_text.lower())

    def test_ola6_checkout_locale_ve_strip_feeds_syndicate_and_compact_pwa(self) -> None:
        api_js = (ROOT / "src" / "js" / "api-client.js").read_text(encoding="utf-8")
        self.assertNotIn("/v1/session/entitlement", api_js)
        self.assertNotIn("/v1/billing/passes/checkout", api_js)
        for route in ["/api/payments/channels", "/api/auth/register", "/api/auth/login", "/api/csrf", "/api/me", "/api/subscriptions/trial", "/api/payments/orders"]:
            self.assertIn(route, api_js, f"Falta ruta real {route} en api-client.js")
        self.assertNotIn("pago_movil", api_js.lower())
        self.assertNotIn("binance_pay", api_js.lower())

        index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="ve-rates-strip"', index_html)
        self.assertIn("$12.00 USD", index_html)
        self.assertIn("$30.00 USD", index_html)
        self.assertIn("$99.00 USD", index_html)
        self.assertIn('data-pay-channel="binance_p2p"', index_html)
        self.assertIn('data-pay-channel="paypal_checkout"', index_html)
        self.assertIn('id="rc-install-app-btn"', index_html)
        self.assertIn('<dialog id="rc-install-dialog"', index_html)
        self.assertIn('id="rc-compact-bar"', index_html)
        self.assertIn('type="application/rss+xml"', index_html)
        self.assertNotIn("segubot", index_html.lower())

        # Feeds RSS 2.0 y JSON Feed 1.1 validos
        feed_xml_path = ROOT / "feed.xml"
        feed_json_path = ROOT / "feed.json"
        self.assertTrue(feed_xml_path.exists(), "Falta feed.xml")
        self.assertTrue(feed_json_path.exists(), "Falta feed.json")
        rss_root = ET.fromstring(feed_xml_path.read_text(encoding="utf-8"))
        self.assertEqual(rss_root.tag, "rss")
        self.assertGreaterEqual(len(rss_root.findall("./channel/item")), 2)

        jf = json.loads(feed_json_path.read_text(encoding="utf-8"))
        self.assertEqual(jf.get("version"), "https://jsonfeed.org/version/1.1")
        self.assertGreaterEqual(len(jf.get("items", [])), 2)
        self.assertNotIn("segubot", json.dumps(jf).lower())

        # Posts con barra de retorno y relacionados
        for post_html_path in (ROOT / "posts").rglob("index.html"):
            ptxt = post_html_path.read_text(encoding="utf-8")
            self.assertIn("Volver a la calculadora RateCents", ptxt)
            self.assertIn("Más guías y análisis publicados", ptxt)
            self.assertIn('type="application/rss+xml"', ptxt)

        # Workflow de sindicacion opcional
        wf_path = ROOT / ".github" / "workflows" / "syndicate-posts.yml"
        self.assertTrue(wf_path.exists(), "Falta .github/workflows/syndicate-posts.yml")
        wf_txt = wf_path.read_text(encoding="utf-8")
        for secret_name in ["DEVTO_API_KEY", "HASHNODE_TOKEN", "TELEGRAM_BOT_TOKEN"]:
            self.assertIn(secret_name, wf_txt)

    def test_ola7_responsive_v22_overflow_containment_and_footer_1x4(self) -> None:
        base_css = (ROOT / "src" / "styles" / "base.css").read_text(encoding="utf-8")
        comp_css = (ROOT / "src" / "styles" / "components.css").read_text(encoding="utf-8")

        # Regla R1: Zero Horizontal Overflow y contencion en base.css
        self.assertIn("overflow-x: clip;", base_css)
        self.assertIn("max-width: 100%;", base_css)
        self.assertIn("min-width: 0;", base_css)
        self.assertIn("overflow-wrap: anywhere;", base_css)

        # Regla R2: Header movil 360px sin recorte
        self.assertIn("max-width: 106px;", comp_css)
        self.assertIn("text-overflow: ellipsis;", comp_css)
        self.assertIn("flex-shrink: 1;", comp_css)

        # Regla R3: Contencion de franja VE de 1 fila
        self.assertIn(".panel--ve-strip", comp_css)
        self.assertIn(".ve-rates-strip", comp_css)
        self.assertIn("overscroll-behavior-x: contain;", comp_css)
        self.assertIn("grid-template-columns: repeat(4, minmax(0, 1fr));", comp_css)

        # Botones disclosure sin recorte derecho
        self.assertIn("white-space: normal;", comp_css)
        self.assertIn("text-align: left;", comp_css)

        # Regla R4: Footer + jw-solutions 1x4 desde >= 768px y centrado 1120px
        self.assertIn("max-width: 1120px;", comp_css)
        self.assertRegex(
            comp_css,
            r"@media\s*\(min-width:\s*768px\)\s*\{\s*\.ecosystem-strip\s*\{[^}]*repeat\(4,\s*minmax\(0,\s*1fr\)\)",
            "Falta regla R4 de .ecosystem-strip 1x4 desde @media (min-width: 768px)",
        )

    def test_fase8a_pin_shortcut_fluid_compact_view_and_sw_v3(self) -> None:
        index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn('id="rc-pin-pair-btn"', index_html)
        self.assertIn('id="rc-pinned-bar"', index_html)
        self.assertIn('id="rc-pinned-jump-btn"', index_html)
        self.assertIn('id="rc-mobile-install-btn"', index_html)
        self.assertIn('data-install-app-trigger', index_html)

        app_js = (ROOT / "src" / "js" / "app.js").read_text(encoding="utf-8")
        self.assertIn("rc_compact_view_v1", app_js)
        self.assertIn("readPinnedShortcut", app_js)
        self.assertIn("savePinnedShortcut", app_js)
        self.assertIn("clearPinnedShortcut", app_js)

        locale_js = (ROOT / "src" / "js" / "locale-context.js").read_text(encoding="utf-8")
        self.assertIn("rc_pinned_shortcut_v1", locale_js)

        comp_css = (ROOT / "src" / "styles" / "components.css").read_text(encoding="utf-8")
        self.assertIn('.compact-toggle-btn[aria-pressed="true"]', comp_css)
        self.assertIn('.pin-pair-btn[aria-pressed="true"]', comp_css)
        self.assertIn("overflow-y: auto;", comp_css)
        self.assertIn("overscroll-behavior-y: contain;", comp_css)
        self.assertIn("env(safe-area-inset-bottom)", comp_css)
        # Cero bloqueo de scroll en modo compacto (sin height: 100dvh ni overflow: hidden en is-compact-view)
        compact_start = comp_css.find("html.is-compact-view")
        self.assertGreater(compact_start, 0)
        compact_section = comp_css[compact_start:]
        self.assertNotRegex(compact_section, r"(?<!min-)height:\s*100dvh;")
        self.assertNotIn("overflow: hidden;", compact_section)

        sw_text = (ROOT / "sw.js").read_text(encoding="utf-8")
        self.assertIn("ratecents-shell-v3", sw_text)

    def test_documentary_triad_exists(self) -> None:
        for rel in [
            "docs/PlanDeTrabajo.md",
            "docs/pendientes.md",
            "docs/MapaDelProyecto.md",
            "CLAUDE.md",
            "TRAE.md",
        ]:
            self.assertTrue((ROOT / rel).exists(), f"Falta archivo obligatorio de gobierno: {rel}")


if __name__ == "__main__":
    unittest.main()
