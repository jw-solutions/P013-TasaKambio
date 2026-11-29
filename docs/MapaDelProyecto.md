# Mapa del Proyecto — P013-TasaKambio

**Última actualización:** 2026-11-29  
**Regla de gobierno:** Consultar este mapa antes de crear, mover, modificar o eliminar cualquier archivo para evaluar su radio de impacto.

---

## Inventario Total de Archivos y Matriz de Dependencias

| Archivo | Capa | Razón de Ser | Depende de | Impacta a |
| :--- | :--- | :--- | :--- | :--- |
| `.gitignore` | Gobierno / Git | Excluye `.env*`, `*.db`, `*.bak*`, `*.tmp` y caches locales. | — | Repositorio Git local |
| `CLAUDE.md` | Gobierno / Espejo | Fuente de verdad técnica local del proyecto (espejo de `TRAE.md`). | `docs/*`, `site.config.json` | Sesiones Claude Code / Antigravity |
| `TRAE.md` | Gobierno / Espejo | Fuente de verdad técnica local del proyecto (espejo de `CLAUDE.md`). | `docs/*`, `site.config.json` | Sesiones TRAE / Antigravity |
| `site.config.json` | Configuración | Configuración maestra desacoplada (marca, dominio, mercados, caché TTL, proyección, exclusiones y enlaces de red). | — | `src/config/site-config.js`, `scripts/build-posts.js`, `tests/*` |
| `index.html` | UI / Frontend | Pantalla principal MVP: calculadora bidireccional multi-país, tasas VE, resumen de tendencia y footer de red. | `src/styles/main.css`, `src/js/app.js` | Usuarios finales, `tests/test_mvp_compliance.py` |
| `proyeccion.html` | UI / Frontend | Vista dedicada de Historial y Proyección a Fecha Futura `X` con 3 escenarios, narrativa separada y disclaimer. | `src/styles/main.css`, `src/js/projection-page.js` | Usuarios finales, `tests/test_mvp_compliance.py` |
| `src/styles/main.css` | UI / Estilos | Estilos neutros estructurales WCAG 2.2 AA (0 estilos inline, sin marca definitiva hasta Fase 2). | — | `index.html`, `proyeccion.html`, `content/templates/post.template.html` |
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
| `scripts/posts-manifest.js` | Automatización / CLI | CLI y módulo de gestión atómica e idempotente de `content/posts-manifest.json`. | `content/posts-manifest.json` | `scripts/build-posts.js`, `tests/engines.test.mjs` |
| `scripts/build-posts.js` | Automatización / Build | Compilador estático de `posts/` con validación de `canonical`, anti-PII/secretos y bloqueo de slugs prohibidos. | `site.config.json`, `post.template.html`, `posts-manifest.js` | `posts/*/index.html`, `tests/engines.test.mjs` |
| `tests/engines.test.mjs` | Pruebas / Node | Pruebas unitarias nativas (`node --test`) para config, caché, calculadora, proyección, narrativa y manifiesto. | `src/*`, `scripts/*`, `site.config.json` | Validación CI / local |
| `tests/test_mvp_compliance.py` | Pruebas / Python | Validación de seguridad (`0 innerHTML`, `0 style` inline, CSP), aislamiento (`P014-SeguBot`) y tríada documental. | Todo el proyecto | Validación CI / local |
| `docs/PlanDeTrabajo.md` | Documentación / Tríada | Hoja de ruta macro y fases del proyecto. | — | Gobierno del proyecto |
| `docs/pendientes.md` | Documentación / Tríada | Cola táctica con Doble Semáforo y bloqueadores técnicos. | — | Gobierno del proyecto |
| `docs/MapaDelProyecto.md` | Documentación / Tríada | Inventario total de archivos y matriz de dependencias. | — | Gobierno del proyecto |
| `docs/FASE0_COMPUERTA_MARCA.md` | Documentación / Fase 0 | Dictamen cerrado (`APPROVED_SUBDOMAIN`) aprobando marca comercial **RateCents** (`ratecents.jw-solutions.com`) e histórico de `TasaKambio`. | — | Desbloqueo de Fase 2 |
| `docs/FASE1_ARQUITECTURA_MVP.md` | Documentación / Fase 1 | Especificación técnica MVP, auditoría `P001`, modelo proyección `X` y estrategia RAM VPS. | — | Ingeniería Fase 1 y posteriores |
| `docs/FASE2_MANUAL_MARCA_ESQUEMA.md` | Documentación / Fase 2 | Plan concreto y esquema del Manual de Marca `RateCents`, tokens WCAG 2.2 AA e inventario de activos `< 120 KB`. | `site.config.json` | Referencia de Fase 2 |
| `docs/MANUAL_MARCA_RATECENTS.md` | Documentación / Marca | Manual de Marca oficial v1.0 de **RateCents** (paleta WCAG 2.2 AA, tipografía `tabular-nums`, isotipo/wordmark y Do's & Don'ts). | `site.config.json` | `src/styles/main.css`, `assets/brand/*` |
| `docs/FASE3_PLAN_ENLACE_P001.md` | Documentación / Fase 3 | Propuesta coordinada de enlace desde `P001` (`jw-solutions.com`) hacia `https://ratecents.jw-solutions.com` (sin ejecutar hasta orden de [J]). | `site.config.json` | Futura ejecución controlada en `P001` |
| `docs/FASE3_DESPLIEGUE_ENTORNO.md` | Documentación / Fase 3 | Diagnóstico real del VPS (`cloudflared`, sin `nginx`/`caddy`, `postgresql.service` no instalado, sin DNS `ratecents`) y requisitos exactos de despliegue. | — | Habilitación de `ratecents.jw-solutions.com` |
| `scripts/generate-brand-assets.py` | Automatización / Marca | Generador determinista sin dependencias de `favicon.ico`, `apple-touch-icon.png` y `og-default.png`. | — | `assets/brand/*.ico`, `assets/brand/*.png` |
| `assets/brand/favicon.svg` | UI / Marca | Isotipo vectorial oficial RateCents (`32×32`, `<= 2 KB`). | — | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/favicon.ico` | UI / Marca | Favicon binario clásico (`32×32`, `<= 4 KB`). | `scripts/generate-brand-assets.py` | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/wordmark.svg` | UI / Marca | Wordmark horizontal oficial RateCents (`164×32`, `<= 4 KB`). | — | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/apple-touch-icon.png` | UI / Marca | Icono Apple Touch (`180×180`, `<= 12 KB`). | `scripts/generate-brand-assets.py` | `index.html`, `proyeccion.html`, `posts/*/index.html` |
| `assets/brand/og-default.png` | UI / Social OG | Tarjeta OpenGraph RateCents (`1200×630`, `<= 65 KB`, fuera del core crítico). | `scripts/generate-brand-assets.py` | Metadatos `og:image` en vistas y `posts/` |
| `assets/icons/currencies.svg` | UI / Iconos | Sprite SVG único de las 6 monedas iniciales (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`, `<= 6 KB`). | — | Futuro enriquecimiento UI de selector/tarjetas |
