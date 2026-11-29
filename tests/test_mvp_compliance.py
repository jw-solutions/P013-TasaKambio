"""Pruebas de cumplimiento de seguridad, aislamiento y gobierno para P013-TasaKambio.

Compatible tanto con `pytest` como con `python -m unittest`.
"""

import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class TestP013MvpCompliance(unittest.TestCase):
    def test_site_config_valid_and_isolated(self) -> None:
        cfg_path = ROOT / "site.config.json"
        self.assertTrue(cfg_path.exists(), "Debe existir site.config.json")
        cfg = json.loads(cfg_path.read_text(encoding="utf-8"))

        self.assertEqual(cfg["projectId"], "P013-TasaKambio")
        self.assertEqual(cfg["environment"], "production")
        self.assertEqual(cfg["brand"]["workingName"], "RateCents")
        self.assertEqual(cfg["brand"]["brandGateStatus"], "APPROVED_SUBDOMAIN")
        self.assertEqual(cfg["brand"]["domain"], "ratecents.jw-solutions.com")
        self.assertEqual(cfg["brand"]["canonicalBaseUrl"], "https://ratecents.jw-solutions.com")
        self.assertTrue(cfg["ecosystemLinks"]["p013SelfActive"])
        self.assertTrue(cfg["ecosystemLinks"]["outboundToP013Enabled"])

        raw_cfg_lower = cfg_path.read_text(encoding="utf-8").lower()
        self.assertNotIn("segubot", raw_cfg_lower)
        self.assertNotIn("p014", raw_cfg_lower)
        self.assertTrue((ROOT / "_headers").exists(), "Debe existir _headers en raiz para Cloudflare Pages")

        excluded_sections = set(cfg["securityAndCompliance"]["excludedSections"])
        self.assertIn("tasas-de-cambio-bcv-hoy", excluded_sections)
        self.assertIn("comision-para-retiro-de-dolares-en-bancos", excluded_sections)

        for item in cfg["ecosystemLinks"]["networkItems"]:
            self.assertNotIn("segubot", str(item.get("id", "")).lower())
            self.assertNotIn("segubot", str(item.get("url", "")).lower())

    def test_zero_unsafe_innerhtml_and_zero_inline_styles(self) -> None:
        html_files = (
            list(ROOT.glob("*.html"))
            + list((ROOT / "content" / "templates").glob("*.html"))
            + list((ROOT / "posts").rglob("*.html"))
        )
        js_files = list((ROOT / "src").rglob("*.js")) + list((ROOT / "scripts").glob("*.js"))

        self.assertGreaterEqual(len(html_files), 4)
        self.assertGreaterEqual(len(js_files), 6)

        inline_style_re = re.compile(r'\bstyle\s*=\s*["\']', re.IGNORECASE)
        for path in html_files:
            content = path.read_text(encoding="utf-8")
            self.assertIsNone(inline_style_re.search(content), f"Estilo inline prohibido en {path}")
            self.assertIn("Content-Security-Policy", content, f"Falta CSP en {path}")

        forbidden_js_re = re.compile(r"\.innerHTML\b|\.outerHTML\b|document\.write\s*\(|\.style\.")
        for path in js_files:
            content = path.read_text(encoding="utf-8")
            self.assertIsNone(forbidden_js_re.search(content), f"Patron inseguro o estilo inline en {path}")

    def test_compiled_posts_have_canonical_and_no_forbidden_topics(self) -> None:
        manifest = json.loads((ROOT / "content" / "posts-manifest.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(manifest["posts"]), 2, "Debe haber al menos 2 posts estaticos compilados")
        inline_style_re = re.compile(r'\bstyle\s*=\s*["\']', re.IGNORECASE)
        unsafe_dom_re = re.compile(r"\.innerHTML\b|\.outerHTML\b|document\.write\s*\(")
        for entry in manifest["posts"]:
            slug = entry["slug"]
            post_html = ROOT / "posts" / slug / "index.html"
            self.assertTrue(post_html.exists(), f"Falta HTML compilado para {slug}")
            html = post_html.read_text(encoding="utf-8")
            self.assertIn(f'<link rel="canonical" href="{entry["canonical_url"]}">', html)
            self.assertIn("No constituye asesoria financiera", html)
            self.assertIsNone(inline_style_re.search(html), f"Estilo inline en {post_html}")
            self.assertIsNone(unsafe_dom_re.search(html), f"DOM inseguro en {post_html}")
            self.assertNotIn("{{", html)
            self.assertNotIn("segubot", html.lower())

    def test_disclaimer_and_static_budget_under_120kb(self) -> None:
        cfg = json.loads((ROOT / "site.config.json").read_text(encoding="utf-8"))
        self.assertIn("No constituyen asesoria financiera", cfg["projection"]["disclaimer"])

        index_html = (ROOT / "index.html").read_text(encoding="utf-8")
        proj_html = (ROOT / "proyeccion.html").read_text(encoding="utf-8")
        self.assertIn('id="home-projection-disclaimer"', index_html)
        self.assertIn('id="proj-disclaimer"', proj_html)

        static_files = (
            [ROOT / "index.html", ROOT / "proyeccion.html", ROOT / "site.config.json"]
            + list((ROOT / "src").rglob("*"))
            + list((ROOT / "posts").rglob("*"))
            + [p for p in (ROOT / "assets").rglob("*") if p.name != "og-default.png"]
        )
        total_bytes = sum(p.stat().st_size for p in static_files if p.is_file())
        self.assertLess(total_bytes, 120 * 1024, f"Peso estatico excede 120 KB: {total_bytes} bytes")

    def test_phase2_brand_assets_exist_within_budgets_and_clean(self) -> None:
        cfg = json.loads((ROOT / "site.config.json").read_text(encoding="utf-8"))
        self.assertTrue(cfg["brand"]["identityLocked"], "Fase 2 debe marcar identityLocked=true")
        self.assertTrue((ROOT / "docs" / "MANUAL_MARCA_RATECENTS.md").exists())

        budgets = {
            "assets/brand/favicon.svg": 2 * 1024,
            "assets/brand/favicon.ico": 4 * 1024,
            "assets/brand/wordmark.svg": 4 * 1024,
            "assets/brand/apple-touch-icon.png": 12 * 1024,
            "assets/icons/currencies.svg": 6 * 1024,
            "assets/brand/og-default.png": 65 * 1024,
        }
        for rel, max_bytes in budgets.items():
            path = ROOT / rel
            self.assertTrue(path.exists(), f"Falta activo de marca Fase 2: {rel}")
            size = path.stat().st_size
            self.assertGreater(size, 0, f"Activo vacio: {rel}")
            self.assertLessEqual(size, max_bytes, f"Activo {rel} excede presupuesto ({size} > {max_bytes})")
            if path.suffix == ".svg":
                svg_text = path.read_text(encoding="utf-8").lower()
                self.assertNotIn("segubot", svg_text)
                self.assertNotIn("<script", svg_text)
                self.assertNotIn("style=", svg_text)

    def test_no_segubot_links_in_runtime_html_or_posts_config(self) -> None:
        posts_cfg = json.loads((ROOT / "content" / "posts-config.json").read_text(encoding="utf-8"))
        self.assertIn("P014-SeguBot", posts_cfg["excludedProjects"])
        for pillar in posts_cfg["topicPillars"]:
            self.assertNotIn("segubot", pillar["projectId"].lower())

        for html_path in [ROOT / "index.html", ROOT / "proyeccion.html"]:
            content = html_path.read_text(encoding="utf-8").lower()
            self.assertNotIn("segubot", content)
            self.assertNotIn("tasas-de-cambio-bcv-hoy", content)
            self.assertNotIn("comision-para-retiro-de-dolares-en-bancos", content)

    def test_no_hardcoded_brand_domains_in_code(self) -> None:
        code_files = list((ROOT / "src").rglob("*.js")) + list((ROOT / "scripts").glob("*.js"))
        forbidden_domains = [
            "placeholder.tasakambio.local",
            "tasakambio.com",
            "tasakambio.app",
            "tasakambio.ve",
            "ratecents.jw-solutions.com",
            "ratecents.com",
        ]
        for path in code_files:
            content = path.read_text(encoding="utf-8").lower()
            for dom in forbidden_domains:
                self.assertNotIn(dom, content, f"Dominio hardcodeado '{dom}' encontrado en {path}")

    def test_zero_broken_local_links_unresolved_tokens_or_pii_in_views(self) -> None:
        view_files = [ROOT / "index.html", ROOT / "proyeccion.html"] + list((ROOT / "posts").rglob("*.html"))
        self.assertGreaterEqual(len(view_files), 4)

        attr_re = re.compile(r'\b(?:href|src)\s*=\s*"([^"]+)"', re.IGNORECASE)
        pii_patterns = [
            re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
            re.compile(r"\bsk-[0-9A-Za-z]{20,}\b"),
            re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
            re.compile(r"\b(?:V|E|J|G)-\d{6,9}\b"),
        ]

        for html_path in view_files:
            text = html_path.read_text(encoding="utf-8")
            self.assertNotIn("{{", text, f"Marcador sin resolver en {html_path}")
            self.assertNotIn("}}", text, f"Marcador sin resolver en {html_path}")

            for pii_re in pii_patterns:
                self.assertIsNone(pii_re.search(text), f"Posible secreto/PII ({pii_re.pattern}) en {html_path}")

            for target in attr_re.findall(text):
                if target.startswith(("http://", "https://", "#", "mailto:", "data:")):
                    continue
                clean_target = target.split("#")[0].split("?")[0]
                if not clean_target:
                    continue
                resolved = (html_path.parent / clean_target).resolve()
                self.assertTrue(
                    resolved.exists(),
                    f"Ruta local rota '{target}' en {html_path} (resuelta a {resolved})",
                )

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
