# Mapa del Proyecto — P013-TasaKambio

**Última actualización:** 2026-12-05 (Ola 4 v2.1 — Cierre técnico)  
**Regla de gobierno:** Consultar este mapa antes de crear, mover, modificar o eliminar cualquier archivo para evaluar su radio de impacto.

---

## Inventario Total de Archivos y Matriz de Dependencias

| Archivo | Capa | Razón de Ser | Depende de | Impacta a |
| :--- | :--- | :--- | :--- | :--- |
| `.gitignore` | Gobierno / Git | Excluye `.env*`, `*.db`, `*.bak*`, `*.tmp` y caches locales. | — | Repositorio Git local |
| `.assetsignore` | Despliegue / Edge | Excluye `docs/`, `tests/`, `scripts/`, `content/`, `.git/`, `.wrangler/` y espejos del bundle estático en Cloudflare Workers Static Assets. | — | `wrangler deploy --assets .` |
| `CLAUDE.md` | Gobierno / Espejo | Fuente de verdad técnica local del proyecto (espejo de `TRAE.md`). | `docs/*`, `site.config.json` | Sesiones Claude Code / Antigravity |
| `TRAE.md` | Gobierno / Espejo | Fuente de verdad técnica local del proyecto (espejo de `CLAUDE.md`). | `docs/*`, `site.config.json` | Sesiones TRAE / Antigravity |
| `site.config.json` | Configuración | Configuración maestra desacoplada (marca, dominio, mercados, caché TTL, proyección, exclusiones y enlaces de red). | — | `src/config/site-config.js`, `scripts/build-posts.js`, `tests/*` |
| `index.html` | UI / Frontend | Pantalla principal MVP: calculadora bidireccional multi-país, tasas VE, resumen de tendencia y footer de red. | `src/styles/main.css`, `src/js/app.js` | Usuarios finales, `tests/test_mvp_compliance.py` |
| `proyeccion.html` | UI / Frontend | Vista dedicada de Historial y Proyección a Fecha Futura `X` con 3 escenarios, narrativa separada y disclaimer. | `src/styles/main.css`, `src/js/projection-page.js` | Usuarios finales, `tests/test_mvp_compliance.py` |
| `src/styles/tokens.css` | UI / Estilos | Tokens cromáticos oficiales RateCents v2.0 (`¢ ·` oscuro/esmeralda/plata + `[data-theme="light"]`, WCAG 2.2 AAA). | — | `index.html`, `proyeccion.html`, `post.template.html` |
| `src/styles/base.css` | UI / Estilos | Reset accesible, `[hidden] { display: none !important; }`, `.nav-user-badge:empty`, `:focus-visible` y `tabular-nums`. | `tokens.css` | `index.html`, `proyeccion.html`, `post.template.html` |
| `src/styles/components.css` | UI / Estilos | Componentes de calculadora, tarjetas, tablas, gráficos SVG, modales `<dialog>` y footer `+ jw-solutions` (`1×4`). | `tokens.css`, `base.css` | `index.html`, `proyeccion.html`, `post.template.html` |
| `src/js/dom-safe.js` | Seguridad / Core | Helpers centralizados (`el`, `svgEl`, `clearNode`, `cleanInput` con guarda UTF-8 `<= 16 KB`, `loadStoredSet`, `saveStoredSet`). | — | `app.js`, `projection-page.js`, `network-footer.js`, `calculator-engine.js` |
| `src/js/i18n.js` | UI / i18n | Motor i18n en 7 idiomas sin recarga (`es` embebido + 6 JSON *lazy* en `data/i18n/*.json`), `resolveLang` y evento `rc:lang`. | `data/i18n/*.json` | `app.js`, `projection-page.js`, `post-page.js`, `network-footer.js` |
| `src/js/ui-shell.js` | UI / Navegación | Controlador de barra móvil compacta (`< 72px`), cajón `#rc-mobile-nav[hidden]` (Escape + foco) y tema oscuro/claro. | — | `app.js`, `projection-page.js`, `post-page.js` |
| `src/js/disclosure.js` | UI / Accesibilidad | Divulgación progresiva (`[data-disclosure-target]`, `aria-expanded="false"` + `hidden`, auto-apertura por `#hash`). | — | `app.js`, `projection-page.js` |
| `src/js/post-page.js` | UI / Guías | Orquestador ligero para páginas estáticas `posts/*/index.html` (header móvil, i18n 7 idiomas, badge de sesión y footer `+ jw-solutions`). | `site-config.js`, `ui-shell.js`, `i18n.js`, `api-client.js`, `network-footer.js` | `posts/*/index.html` |
| `src/js/api-client.js` | Datos / Sesión Pro | Cliente API central (`https://api.jw-solutions.com`) con `credentials: 'include'`, CSRF solo en memoria, timeout `<= 6s` y degradación offline (`rc_plan_state_v1`). | `site.config.json`, `dom-safe.js` | `pro-funnel.js`, `post-page.js`, `tests/engines.test.mjs` |
| `src/js/modal-dialog.js` | UI / Accesibilidad | Controlador resiliente de modales `<dialog>` (`showModal` + fallback `open`), cierre `Escape`/backdrop con devolución de foco y portapapeles. | — | `pro-funnel.js` |
| `src/js/pro-funnel.js` | UI / Conversión | Orquestador del embudo Freemium (`Plan Básico $0`) → `Plan Pro` (`30d/90d/365d` + Trial 7d) conectado a `#rc-pro-dialog` y `.nav-user-badge`. | `api-client.js`, `modal-dialog.js`, `i18n.js` | `app.js`, `projection-page.js` |
| `data/i18n/{en,pt-BR,pt-PT,fr,de,it}.json` | Contenido / i18n | 6 diccionarios *lazy* bajo demanda (`< 86 KB`/idioma) con paridad 1:1 de claves respecto a `BASE_ES`. | — | `src/js/i18n.js`, `tests/*` |
| `src/config/site-config.js` | Configuración / Core | Carga y valida `site.config.json`; filtra monedas activas y enlaces seguros (bloquea `P014-SeguBot` y `P013` inactivo). | `site.config.json` | `app.js`, `projection-page.js`, `network-footer.js`, `tests/engines.test.mjs` |
| `src/js/cache-manager.js` | Datos / Caché | Gestor de caché cliente con TTL, `stale-while-revalidate` y throttling de consultas espaciadas. | — | `rates-service.js`, `tests/engines.test.mjs` |
| `src/js/rates-service.js` | Datos / Servicios | Adaptador de fuentes de tasas (`ve.dolarapi.com/v1` + referencia global) con timeout, caché TTL y fallback determinista. | `cache-manager.js`, `projection-engine.js` | `app.js`, `projection-page.js` |
| `src/js/calculator-engine.js` | Lógica / Motor | Motor puro de conversión bidireccional multi-país y parser numérico `es-VE`. | — | `app.js`, `projection-page.js`, `tests/engines.test.mjs` |
| `src/js/projection-engine.js` | Lógica / Motor | Motor matemático determinista $O(n)$ para análisis histórico y proyección a fecha `X` (3 escenarios). | — | `app.js`, `projection-page.js`, `rates-service.js`, `tests/engines.test.mjs` |
| `src/js/projection-narrative.js` | Lógica / Narrativa | Capa separada de explicación narrativa local + contrato JSON inter-IA opcional + disclaimer obligatorio. | — | `app.js`, `projection-page.js`, `tests/engines.test.mjs` |
| `src/js/svg-chart.js` | UI / Visualización | Renderizador SVG accesible con `createElementNS` (0 `innerHTML`, 0 `style` inline). | — | `app.js`, `projection-page.js` |
| `src/js/network-footer.js` | UI / Ecosistema | Renderiza pie de página `Explore More jw-solutions` sin `P014-SeguBot` ni enlace activo a `P013`. | `site-config.js` | `app.js`, `projection-page.js` |
| `src/js/app.js` | UI / Controlador | Orquestador de `index.html`. | `site-config.js`, `rates-service.js`, `calculator-engine.js`, `projection-engine.js`, `projection-narrative.js`, `svg-chart.js`, `network-footer.js` | `index.html` |
| `src/js/projection-page.js` | UI / Controlador | Orquestador de `proyeccion.html`. | `site-config.js`, `rates-service.js`, `calculator-engine.js`, `projection-engine.js`, `projection-narrative.js`, `svg-chart.js`, `network-footer.js` | `proyeccion.html` |
| `content/posts-config.json` | Contenido / Config | Pilares temáticos de `posts` orientados a proyectos activos de `jw-solutions` (sin `P014-SeguBot`) y exclusiones. | — | `scripts/build-posts.js`, `tests/test_mvp_compliance.py` |
| `content/posts-manifest.json` | Contenido / Estado | Manifiesto editorial de idempotencia v1 para artículos estáticos. | — | `scripts/posts-manifest.js`, `scripts/build-posts.js` |
| `content/posts/control-flujo-multimoneda-pymes.json` | Contenido / Fuente | Artículo semilla enfocado en `P001-jw-solutions-website` (BI multimoneda, sin PII ni `P014-SeguBot`). | `content/posts-config.json` | `scripts/build-posts.js`, `posts/control-flujo-multimoneda-pymes/index.html` |
| `posts/control-flujo-multimoneda-pymes/index.html` | Contenido / Salida | HTML estático compilado con `canonical`, CSP estricta y 0 estilos inline. | `post.template.html`, `scripts/build-posts.js` | Usuarios finales, `tests/test_mvp_compliance.py` |
| `content/posts/estandarizar-codigo-dax-sql-python-equipos.json` | Contenido / Fuente | Segundo artículo semilla enfocado en `P012-jw-solutions-Formatter` (calidad de código DAX/SQL/Python, sin PII ni `P014-SeguBot`). | `content/posts-config.json` | `scripts/build-posts.js`, `posts/estandarizar-codigo-dax-sql-python-equipos/index.html` |
| `posts/estandarizar-codigo-dax-sql-python-equipos/index.html` | Contenido / Salida | HTML estático compilado con `canonical`, CSP estricta y 0 estilos inline. | `post.template.html`, `scripts/build-posts.js` | Usuarios finales, `tests/test_mvp_compliance.py` |
| `content/templates/post.template.html` | Contenido / Plantilla | Plantilla HTML estática para artículos con `canonical`, OpenGraph, CSP estricta y 0 `style` inline. | `src/styles/main.css` | `scripts/build-posts.js`, `tests/engines.test.mjs` |
| `scripts/build_static_pages.py` | Automatización / Build | Generador estático determinista único en Python estándar: compila `pares/*/index.html`, `posts/*/index.html`, `sitemap.xml`, `robots.txt`, 8 `hreflang`, JSON-LD y CSP 1:1 desde `_headers`. | `site.config.json`, `_headers`, `content/posts/*.json` | `pares/*`, `posts/*`, `sitemap.xml`, `robots.txt`, `content/posts-manifest.json` |
| `pares/<slug>/index.html` | SEO / Páginas Par | 6 páginas estáticas SEO (`usd-a-ves`, `eur-a-ves`, `cop-a-ves`, `clp-a-ves`, `pen-a-ves`, `ves-a-usd`) con tabla de referencia, CTA `?from=&to=`, 8 `hreflang` y JSON-LD. | `scripts/build_static_pages.py`, `src/js/post-page.js` | Usuarios finales, SEO orgánico |
| `sitemap.xml` / `robots.txt` | SEO / Rastreo | Mapa de sitio determinista y directivas de rastreo para `https://ratecents.jw-solutions.com`. | `scripts/build_static_pages.py` | Buscadores e IndexNow |
| `.github/workflows/indexnow.yml` | CI / SEO | Notificación automática a IndexNow en cada `push` a `main` usando `secrets.INDEXNOW_KEY`. | `sitemap.xml` | Indexación automática mundial |
| `tests/engines.test.mjs` | Pruebas / Node | Pruebas unitarias nativas (`node --test`) para config, caché, calculadora, proyección, narrativa y manifiesto. | `src/*`, `scripts/*`, `site.config.json` | Validación CI / local |
| `tests/test_mvp_compliance.py` | Pruebas / Python | Validación de seguridad (`0 innerHTML`, `0 style` inline, CSP), aislamiento (`P014-SeguBot`) y tríada documental. | Todo el proyecto | Validación CI / local |
| `docs/PlanDeTrabajo.md` | Documentación / Tríada | Hoja de ruta macro y fases del proyecto. | — | Gobierno del proyecto |
| `docs/pendientes.md` | Documentación / Tríada | Cola táctica con Doble Semáforo y bloqueadores técnicos. | — | Gobierno del proyecto |
| `docs/MapaDelProyecto.md` | Documentación / Tríada | Inventario total de archivos y matriz de dependencias. | — | Gobierno del proyecto |
| `docs/FASE0_COMPUERTA_MARCA.md` | Documentación / Fase 0 | Dictamen cerrado (`APPROVED_SUBDOMAIN`) aprobando marca comercial **RateCents** (`ratecents.jw-solutions.com`) e histórico de `TasaKambio`. | — | Desbloqueo de Fase 2 |
| `docs/FASE1_ARQUITECTURA_MVP.md` | Documentación / Fase 1 | Especificación técnica MVP, auditoría `P001`, modelo proyección `X` y estrategia RAM VPS. | — | Ingeniería Fase 1 y posteriores |
| `docs/FASE2_MANUAL_MARCA_ESQUEMA.md` | Documentación / Fase 2 | Plan concreto y esquema del Manual de Marca `RateCents`, tokens WCAG 2.2 AA e inventario de activos `< 120 KB`. | `site.config.json` | Referencia de Fase 2 |
| `docs/MANUAL_MARCA_RATECENTS.md` | Documentación / Marca | Manual de Marca oficial v2.0 de **RateCents** (identidad `¢ ·` oscura/esmeralda/plata, paleta WCAG 2.2 AAA e inventario). | `site.config.json` | `src/styles/tokens.css`, `assets/brand/*` |
| `docs/ManualDeMarca.md` | Documentación / Marca | Espejo resumido del Manual de Marca v2.0 alineado a Guía Maestra v2.1. | `docs/MANUAL_MARCA_RATECENTS.md` | Gobierno de marca |
| `assets/brand/og-default.svg` | UI / Social OG | Tarjeta OpenGraph vectorial ligera (`1200×630`, `viewBox`, identidad `¢ ·`). | — | Activo social/OG vectorial |
| `docs/FASE3_PLAN_ENLACE_P001.md` | Documentación / Fase 3 | Propuesta coordinada de enlace desde `P001` (`jw-solutions.com`) hacia `https://ratecents.jw-solutions.com` (sin ejecutar hasta orden de [J]). | `site.config.json` | Futura ejecución controlada en `P001` |
| `docs/FASE3_DESPLIEGUE_ENTORNO.md` | Documentación / Fase 3 | Diagnóstico real del VPS (`cloudflared`, sin `nginx`/`caddy`, `postgresql.service` no instalado, sin DNS `ratecents`) y requisitos exactos de despliegue. | — | Habilitación de `ratecents.jw-solutions.com` |
| `scripts/generate-brand-assets.py` | Automatización / Marca | Generador determinista sin dependencias de `favicon.ico`, `apple-touch-icon.png` y `og-default.png`. | — | `assets/brand/*.ico`, `assets/brand/*.png` |
| `assets/brand/favicon.svg` | UI / Marca | Isotipo vectorial oficial RateCents (`32×32`, `<= 2 KB`). | — | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/favicon.ico` | UI / Marca | Favicon binario clásico (`32×32`, `<= 4 KB`). | `scripts/generate-brand-assets.py` | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/wordmark.svg` | UI / Marca | Wordmark horizontal oficial RateCents (`164×32`, `<= 4 KB`). | — | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/apple-touch-icon.png` | UI / Marca | Icono Apple Touch (`180×180`, `<= 12 KB`). | `scripts/generate-brand-assets.py` | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/og-default.png` | UI / Social OG | Tarjeta OpenGraph RateCents (`1200×630`, `<= 65 KB`, fuera del core crítico). | `scripts/generate-brand-assets.py` | Metadatos `og:image` en vistas y `posts/` |
| `assets/icons/currencies.svg` | UI / Iconos | Sprite SVG único de las 6 monedas iniciales (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`, `<= 6 KB`). | — | Futuro enriquecimiento UI de selector/tarjetas |
