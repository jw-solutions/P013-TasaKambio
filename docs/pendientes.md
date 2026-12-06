# Registro de Pendientes — P013-TasaKambio

**Última actualización:** 2026-12-05 (Ola 5B completada — 0 pendientes abiertos)  
**Estándar:** Doble Semáforo obligatorio (Progreso y Severidad en columnas separadas).

---

## 1. Tareas de Fases 0 y 1

| ID | Tarea | Progreso | Notas |
| :--- | :--- | :---: | :--- |
| `F0A-01` | Evaluar disponibilidad comercial y viabilidad de "TasaKambio" | ✅ | Dictamen en `docs/FASE0_COMPUERTA_MARCA.md` (alerta fonética `Kambio` / `TKambio`). |
| `F0A-02` | Crear `site.config.json` y módulo validador desacoplado | ✅ | `site.config.json` + `src/config/site-config.js`. |
| `F0A-03` | Validación y cierre de marca comercial **RateCents** (`ratecents.jw-solutions.com`) | ✅ | Cerrada (`APPROVED_SUBDOMAIN`) en `site.config.json` y `docs/FASE0_COMPUERTA_MARCA.md`. Habilita Fase 2. |
| `F0B-01` | Auditar `P001-jw-solutions-website` en modo solo lectura | ✅ | Documentado en `docs/FASE1_ARQUITECTURA_MVP.md` (0 archivos modificados en `P001`). |
| `F1-01` | Implementar calculadora bidireccional multi-país (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`) | ✅ | `src/js/calculator-engine.js`, `src/js/app.js`, `index.html`. |
| `F1-02` | Implementar motor de Historial y Proyección a Fecha Futura `X` separado de narrativa + disclaimer | ✅ | `src/js/projection-engine.js`, `src/js/projection-narrative.js`, `proyeccion.html`. |
| `F1-03` | Implementar caché con TTL, `stale-while-revalidate` y consultas espaciadas | ✅ | `src/js/cache-manager.js`, `src/js/rates-service.js`. |
| `F1-04` | Implementar manifiesto idempotente y compilador estático para `posts/` | ✅ | `scripts/posts-manifest.js`, `scripts/build-posts.js`, `content/posts-manifest.json`. |
| `F1-05` | Implementar footer `Explore More jw-solutions` sin `P014-SeguBot` ni enlace activo a `P013` | ✅ | `src/js/network-footer.js` + validación en `site-config.js`. |
| `F1-06` | Ejecutar suite de pruebas unitarias y de cumplimiento (`node --test` + `unittest`) | ✅ | `tests/engines.test.mjs` (casos borde ampliados) y `tests/test_mvp_compliance.py` (incluye `posts/`). |
| `F1-07` | Validar compilación estática idempotente real con 2 posts semilla (`P001` y `P012`) | ✅ | 2 ejecuciones consecutivas de `build-posts.js` → 2 entradas únicas en manifiesto, `MANIFEST OK`. |
| `F1-08` | Parametrizar dominio/`canonical`/`outputDir` desde configuración (0 dominios hardcodeados) + test de migración | ✅ | `site-config.js`, `build-posts.js`, `posts-manifest.js`, `engines.test.mjs`, `test_mvp_compliance.py`. |
| `F2-00` | Crear borrador documental del Manual de Marca y presupuesto de activos (`docs/FASE2_MANUAL_MARCA_ESQUEMA.md`) | ✅ | Esquema preparatorio completado. |
| `F2-01` | Redactar Manual de Marca oficial de **RateCents** (`docs/MANUAL_MARCA_RATECENTS.md`) con contraste WCAG 2.2 AA y `tabular-nums` | ✅ | Paleta verificada AA+/AAA, reglas de isotipo/wordmark y Do's & Don'ts. |
| `F2-02` | Generar y optimizar los 6 activos gráficos (`favicon.svg`, `favicon.ico`, `wordmark.svg`, `apple-touch-icon.png`, `currencies.svg`, `og-default.png`) | ✅ | Todos dentro de presupuesto y validados por `test_phase2_brand_assets_exist_within_budgets_and_clean`. |
| `F2-03` | Integrar tokens `RateCents` en `src/styles/main.css`, favicons/OG/wordmark en vistas y plantilla `posts` | ✅ | `0 style` inline, `0 innerHTML` inseguro, CSP sin `'unsafe-inline'`, recompilación idempotente verificada. |
| `F4-01` | Definir guía operativa y checklist exacto de Fase 4 (bundle `< 120 KB`, TTL, WCAG 2.2 AA, comandos VPS `107.172.159.114`) | ✅ | Documentado en `docs/PlanDeTrabajo.md` + regresión de peso `< 120 KB` automatizada en `test_mvp_compliance.py`. |
| `F4-02` | Ejecutar auditoría final de vistas (0 `{{...}}`, 0 rutas rotas, 0 PII/secretos, 0 `style` inline, 0 `innerHTML`) y mediciones reales solo lectura del VPS `107.172.159.114` | ✅ | RAM disponible `3,144 MB`, disco 73% libre, `jw-api.service` `76.9 MB / 512M-768M`, `segubot.service` `113.0 MB`, core `89.93 KB`. |
| `F3-00` | Documentar propuesta coordinada de enlace desde `P001-jw-solutions-website` hacia `https://ratecents.jw-solutions.com` (sin ejecutar aún) | ✅ | `docs/FASE3_PLAN_ENLACE_P001.md` listo; `P001` intacto. |
| `F3-01` | Auditar entorno VPS (`nginx`/`caddy`/`cloudflared`, DNS `ratecents.jw-solutions.com`) y aclarar estado de `postgresql.service` | ✅ | `docs/FASE3_DESPLIEGUE_ENTORNO.md`: sin `vhost` ni DNS aún; `postgresql.service` `not-found` (no instalado localmente); `p013SelfActive: false`, `outboundToP013Enabled: false`. |
| `F3-02` | Sincronizar `canonical`/`hreflang`/`og:url` (`ratecents.jw-solutions.com`), alinear `Explore More jw-solutions` (`formatter`/`codelab`), validar suite y subir a `https://github.com/jw-solutions/P013-TasaKambio` | ✅ | Recompilación idempotente (`MANIFEST OK`), `6/6` `node --test`, `9/9` `unittest`, core `82.98 KB` (`86.53 KB` con `og-default.png`), `0` secretos/PII. |
| `O1-01` | Ejecutar **Ola 1 v2.1**: saneamiento `site.config.json` (flags apagados, 7 idiomas, `rc_rates_cache_v1`, `0` códigos internos públicos), CSP única 1:1, CSS modular (`tokens`/`base`/`components`) con paleta `¢ ·` AAA, `dom-safe.js` (UTF-8 `16 KB`), monograma `{CF}` y activos v2.0 sin EXIF | ✅ | `15/15` `node --check`, `6/6` `node --test`, `10/10` `unittest`, `MANIFEST OK`, `main.css` eliminado. |
| `O2-01` | Ejecutar **Ola 2 v2.1**: header 1 fila `>= 1080px` / barra `< 72px` móvil + `#rc-mobile-nav[hidden]`, i18n 7 idiomas (`i18n.js` + 6 JSON *lazy* `< 86 KB`), `disclosure.js` (`aria-expanded="false"` + `hidden`) y footer `+ jw-solutions` traducido en vivo (`rc:lang`) | ✅ | `19/19` `node --check`, `7/7` `node --test`, `11/11` `unittest`, `MANIFEST OK`, 4 niveles de presupuesto v2.1 en verde. |
| `O3-01` | Ejecutar **Ola 3 v2.1**: `api-client.js` (`credentials: 'include'`, CSRF en memoria, degradación offline), comparativa Plan Básico ($0) vs Pro (`30d/90d/365d` + Trial 7d), `modal-dialog.js` (`<dialog id="rc-pro-dialog">` con foco y portapapeles) y paridad 1:1 en 7 idiomas | ✅ | `22/22` `node --check`, `8/8` `node --test`, `12/12` `unittest`, `MANIFEST OK`, 4 presupuestos v2.1 en verde. |
| `O4-01` | Ejecutar **Ola 4 v2.1**: `scripts/build_static_pages.py` determinista, 6 páginas SEO (`pares/*`), `posts/*`, `sitemap.xml`, `robots.txt`, 8 `hreflang`, JSON-LD, `.github/workflows/indexnow.yml`, retiro de scripts Node legados y compuertas QA v2.1 | ✅ | Idempotencia x2 OK, `20/20` `node --check`, `7/7` `node --test`, `13/13` `unittest`, 4 presupuestos v2.1 en verde; listo para despliegue Edge (flags `false`). |
| `P1-01` | **Pendiente #1 — Git Push + IndexNow + Despliegue Edge v10** en Worker Static Assets `p013-tasakambio` (`ratecents.jw-solutions.com`) | ✅ | Desplegado en vivo en Cloudflare Edge (`6/6 HTTP 200` con nuevos ETags y CSP 1:1 con `https://api.jw-solutions.com`, `.wrangler/` excluido y purgado `404`, IndexNow `workflow_dispatch` en `success`). |
| `P2-01` | **Pendiente #2 — Enlace coordinado en `P001` + encendido de flags (`p013SelfActive`, `outboundToP013Enabled`)** | ✅ | **Completado (2026-12-05):** respaldo `.bak` generado fuera del repo, `RateCents` enlazado en `P001/index.html` (`#herramientas`, `#ecosystem-strip` con isotipo `¢ ·` y `#modal-tool-fx`), `P001` pusheado (`HTTP 200`), flags encendidos en `site.config.json`, `P013` re-desplegado en Edge (`HTTP 200`) y suites 100 % PASS. |
| `O5A-01` | **Ola 5A — UX 1-Toque, Brecha %, Copiar Resumen, Semáforo de Volatilidad y Gráfico SVG Interactivo** | ✅ | **Completada (2026-12-05):** chips rápidos (`10/20/50/100/500`), `#rc-copy-summary-btn` + `aria-live`, píldora contextual de brecha `BCV` vs. mercado (%), `volatilityLevel` + semáforo AAA y nodos SVG enfocables por teclado con `.chart-readout`; paridad i18n en 7 idiomas (`<= 9.14 KB`), `20/20` `node --check`, `9/9` `node --test`, `14/14` `unittest`, 4 presupuestos v2.1 en verde (`147.20 KB` portada). |
| `O5B-01` | **Ola 5B — SEO Programático (20 Corredores + `FAQPage`), `/widget.html` y PWA Offline (`manifest.webmanifest` + `sw.js`)** | ✅ | **Completada (2026-12-05):** `20` pares SEO (`<= 11.43 KB`/pág.) con tabla directa/inversa y `FAQPage`, `24` URLs en `sitemap.xml`, `/widget.html` + generador `<iframe>` en 7 idiomas, PWA instalable con `sw.js` (*Network-Only* en APIs) y CSP con `frame-ancestors *` exclusivo en `/widget.html`; `22/22` `node --check`, `9/9` `node --test`, `15/15` `unittest`, portada `155.37 KB`, total `509.23 KB`, Edge `HTTP 200` + IndexNow. **0 pendientes abiertos.** |

---

## 2. Pendientes Técnicos (Bloqueadores y Siguientes Fases)

| ID | Descripción Técnica | Progreso | Severidad | Acción Requerida |
| :--- | :--- | :---: | :---: | :--- |
| `PT-01` | **Compuerta de Marca (`TasaKambio` → `RateCents`):** resuelta adoptando `RateCents` en `ratecents.jw-solutions.com`. | ✅ | 🟢 | Cerrada (`APPROVED_SUBDOMAIN`). Migración futura a `.com`/`.app` queda lista en 1 línea de `site.config.json`. |
| `PT-02` | **Serie histórica real persistida:** actualmente `rates-service.js` genera serie anclada determinista en cliente hasta conectar cron/snapshot estático `data/history-ve.json`. | ❓ | 🟡 | En Fase 3, generar JSON estático diario ligero fuera del VPS (GitHub Actions) sin proceso residente. |
| `PT-03` | **Activación de enlaces en ecosistema (`P001` ↔ `RateCents`):** enlace activo en `jw-solutions.com` y flags encendidos en `site.config.json`. | ✅ | 🟢 | Ejecutado y verificado en vivo bajo autorización expresa de [J] (2026-12-05). |
| `PT-04` | **Fase 2 (Manual de Marca `RateCents` y activos gráficos WCAG 2.2 AA):** completada y verificada dentro de `< 120 KB`. | ✅ | 🟢 | Manual, 6 activos optimizados y tokens integrados en producción local. |
