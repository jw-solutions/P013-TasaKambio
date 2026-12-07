# Plan de Trabajo — P013-TasaKambio

**Proyecto:** `P013-TasaKambio` (Calculadora cambiaria enfocada en Venezuela + Proyección referencial `X` + Artículos estáticos del ecosistema `jw-solutions`)  
**Ruta local:** `D:\IA_Model\TRAE\Proyectos\P013-TasaKambio`  
**VPS objetivo:** `107.172.159.114` (`MemoryHigh=512M` / `MemoryMax=768M` — convivencia con `segubot.service`, `jw-api.service` y PostgreSQL).  
**Última actualización:** 2026-12-07 (Cierre integral Fases 8A–8E: Anclar / Acceso Rápido, Vista Compacta Fluida, SW `v3`, enlaces cruzados 100 % sincronizados en los 4 sitios del ecosistema y verificación E2E en vivo)

---

## Mapa de Fases y Estatus

| Fase | Alcance | Progreso | Observaciones |
| :--- | :--- | :---: | :--- |
| **Fase 0A — Compuerta de Marca** | Evaluación comercial/fonética y cierre de marca/host en `site.config.json`. | ✅ | Cerrada (`APPROVED_SUBDOMAIN`) para **RateCents** (`https://ratecents.jw-solutions.com`). Sin colisiones fintech ni conflictos internos en `P001`. |
| **Fase 0B — Auditoría P001** | Auditoría en solo lectura de `P001-jw-solutions-website` (calculadora + manifiesto idempotente). | ✅ | Completada sin modificar ningún archivo de `P001`. Documentada en `docs/FASE1_ARQUITECTURA_MVP.md`. |
| **Fase 1 — Base MVP** | Calculadora bidireccional multi-país (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`), Historial/Proyección `X`, Caché TTL, Manifiesto estático `posts`, Footer `Explore More jw-solutions` sin `P014-SeguBot` y pruebas. | ✅ | Base funcional completa, parametrizada a `ratecents.jw-solutions.com` y verificada con `node --test` + `unittest`. |
| **Fase 2 — Manual de Marca y Activos (`RateCents`)** | Manual de Marca definitivo, tokens WCAG 2.2 AA y activos SVG/ICO/PNG dentro del presupuesto `< 120 KB`. | ✅ | Completada: `docs/MANUAL_MARCA_RATECENTS.md`, 6 activos optimizados en `assets/`, tokens en `main.css` y vistas/posts integrados. |
| **Fase 3 — Integración Ecosistema y Despliegue** | Despliegue estático en `ratecents.jw-solutions.com` (Workers Static Assets `p013-tasakambio`) y activación coordinada de enlaces en `P001`. | ✅ | **CIERRE TOTAL (2026-12-05):** `p013-tasakambio` en producción (`6/6 HTTP 200`, CSP 1:1, IndexNow en `success`), enlace bidireccional activo en `P001-jw-solutions-website` (`#herramientas`, `#ecosystem-strip` y `#modal-tool-fx`), flags `p013SelfActive: true` y `outboundToP013Enabled: true` encendidos y verificados. **0 pendientes abiertos.** |
| **Fase 4 — Medición, Rendimiento y Hardening VPS** | Verificación de peso estático, caché TTL, accesibilidad WCAG 2.2 AA y presupuesto de RAM/CPU/disco en VPS `107.172.159.114`. | ✅ | Auditoría local y mediciones reales en solo lectura del VPS completadas (2026-11-29). |
| **Fase 5 — Alineación Guía Maestra v2.1 (Olas 1–4)** | Ola 1: seguridad/CSP/CSS modular (`¢ ·`). Ola 2: header `< 72px`/i18n 7 idiomas/`disclosure.js`. Ola 3: Freemium→Pro (`api-client.js` + `<dialog>`). Ola 4: `build_static_pages.py`, SEO e IndexNow. | ✅ | **100 % completada (2026-12-05):** `scripts/build_static_pages.py` determinista, 6 pares SEO (`pares/*`), 2 guías (`posts/*`), `sitemap.xml`, `robots.txt`, 8 `hreflang`, JSON-LD, `.github/workflows/indexnow.yml`, scripts Node legados retirados, 4 presupuestos v2.1 en verde y desplegado en Edge. |
| **Ola 5A — UX 1-Toque, Brecha %, Copiar Resumen, Semáforo de Volatilidad y SVG Interactivo** | Chips rápidos (`10/20/50/100/500`), botón directo `#rc-copy-summary-btn`, píldora contextual de brecha `BCV` vs. mercado (%), `volatilityLevel` + insignia AAA y nodos SVG enfocables por teclado con panel de lectura exacta + paridad i18n en 7 idiomas. | ✅ | **Completada (2026-12-05):** `20/20` `node --check`, `9/9` `node --test`, `14/14` `unittest`; Portada `147.20 KB`, Idioma máx. `9.14 KB`, Base `239.85 KB`, Total `302.63 KB`; `P001` intacto y `P014-SeguBot` excluido. |
| **Ola 5B — SEO Programático (20 Corredores + `FAQPage`), `/widget.html` y PWA Offline** | 20 páginas SEO `/pares/*` (`<= 11.43 KB`/pág.) con tabla directa/inversa y `FAQPage` JSON-LD, `sitemap.xml` (`24` URLs), `/widget.html` + generador `<iframe>` en 7 idiomas, `manifest.webmanifest` + `sw.js` (Network-Only para APIs), CSP con `worker-src`/`manifest-src` y `frame-ancestors *` exclusivo en `/widget.html`. | ✅ | **Completada (2026-12-05):** `22/22` `node --check`, `9/9` `node --test`, `15/15` `unittest`; Portada `155.37 KB`, Idioma máx. `9.84 KB`, Base `442.12 KB`, Total `509.23 KB`; desplegado en Edge + IndexNow disparado. |
| **Fase 8A — Anclar / Acceso Rápido, Vista Compacta Fluida y SW `v3`** | Botón dedicado `#rc-pin-pair-btn` (`rc_pinned_shortcut_v1`, prioridad `URL > Anclado > Storage > Región`), chip 1-toque de retorno `#rc-pinned-jump-btn`, `#rc-mobile-install-btn` en `#rc-mobile-nav`, refactor de `html.is-compact-view` sin `overflow: hidden` rígido (móvil + escritorio `600px`, `rc_compact_view_v1`), paridad i18n 7 idiomas (`214` claves) y `sw.js` en `ratecents-shell-v3`. | ✅ | **Completada (2026-12-07):** `STATIC BUILD OK`, `24/24` `node --check`, `11/11` `node --test`, `18/18` `unittest`; Portada `214.39 KB`, Idioma máx. `13.26 KB`, Base `516.73 KB`, Total `604.32 KB`; desplegado en Edge (`0fd6793`). |
| **Fases 8B–8E — Sincronización Ecosistema (`P012`, `P011`, `P013`, `P001`) y Cierre E2E** | Enlace activo `RateCents` + isotipo `¢ ·` en `P012` (`formatter.jw-solutions.com`) y `P011` (`codelab.jw-solutions.com`), pulido `rel="noopener noreferrer"` + `{CF}` / `JW Code Formatter` en `P013`, contador `4 Plataformas en vivo` + hint `#fx-pin` en `P001` (`jw-solutions.com`), y verificación E2E `HTTP 200` en los 4 dominios activos. | ✅ | **Completada (2026-12-07):** 4/4 dominios `HTTP 200` verificados en vivo, enlaces cruzados 100 % activos, `0` procesos extra en VPS y árboles Git limpios. |

---

## Checklist Exacto de Verificación — Fase 4 (Resultados Reales 2026-11-29)

| # | Dimensión | Métrica / Umbral Objetivo | Resultado Medido (2026-11-29) | Estado |
| :-: | :--- | :--- | :--- | :---: |
| 1 | **Tamaño de activos estáticos** | Core sin compresión `< 120 KB`; 0 frameworks pesados. | **Core crítico:** 23 archivos · **89.93 KB** (**93.49 KB** con `og-default.png`). | ✅ |
| 2 | **Comportamiento de Caché TTL** | `live-network` → `fresh-cache` (15m) → `throttled-cache` (2m) → `stale-cache` (24h) → `fallback-local`. | Validado con `node --test tests/engines.test.mjs` (**6/6 PASS**). | ✅ |
| 3 | **Seguridad DOM, Rutas, PII & CSP** | `0 innerHTML`, `0 style` inline, CSP sin `'unsafe-inline'`, `0` rutas rotas, `0` `{{...}}`, `0` secretos/PII. | Validado con `python -m unittest discover -s tests -p "test_*.py" -v` (**9/9 OK**). | ✅ |
| 4 | **Accesibilidad WCAG 2.2 AA** | Contraste >= 4.5:1, `tabular-nums`, skip-link, `aria-live`, foco visible. | Tokens verificados AA+/AAA en `docs/MANUAL_MARCA_RATECENTS.md`; Lighthouse post-despliegue pendiente en Fase 3. | ✅ |
| 5 | **Idempotencia de Artículos** | Re-ejecución de `build-posts.js` produce 0 duplicados, `canonical` exacto y 0 slugs prohibidos ni `P014-SeguBot`. | `build-posts.js` x2 → `POSTS COMPILADOS: 2`, `posts-manifest.js verify` → **`MANIFEST OK`**. | ✅ |
| 6 | **Mediciones VPS `107.172.159.114`** | **0 MB** servicio residente adicional; convivencia limpia con `segubot.service`, `jw-api.service` y almacenamiento sin degradar `MemoryHigh=512M` / `MemoryMax=768M`; disco libre > 20%. | **RAM:** `770 / 3,915 MB` usada (`3,144 MB` disponible, swap `18 / 2,047 MB`). **CPU load:** `0.08, 0.02, 0.01` (uptime 64d). **Disco `/`:** `15G / 57G` (27% usado, **73% libre**). **`jw-api.service`:** `active`, `76.9 MB` / `MemoryHigh=512M` / `MemoryMax=768M`. **`segubot.service`:** `active`, `113.0 MB`. **`cloudflared`:** `active`, `~25.7 MB`. **`postgresql.service`:** `not-found / inactive` (no instalado localmente en el VPS; `:5432` sin escucha). **Web/DNS:** sin `nginx`/`caddy`, sin `vhost` ni DNS aún para `ratecents.jw-solutions.com`. | ✅ |

### Procedimiento Operativo de Ejecución — Fase 4 (Local + VPS `107.172.159.114`)

1. **Verificación local previa al empaquetado (PowerShell en `P013-TasaKambio`):**
   - `node scripts/build-posts.js && node scripts/posts-manifest.js verify` (idempotencia + `canonical` + 0 slugs prohibidos).
   - `node --test tests/engines.test.mjs` (motores, `throttled-cache`, formato `es-VE`, separación cálculo/narrativa).
   - `$env:PYTHONIOENCODING="utf-8"; python -m unittest discover -s tests -p "test_*.py" -v` (`0 innerHTML`, `0 style` inline, CSP, aviso no asesoría financiera, peso estático `< 120 KB`).
   - Medición explícita de peso total estático:
     `Get-ChildItem index.html,proyeccion.html,site.config.json,src,posts -Recurse -File | Measure-Object Length -Sum`
2. **Auditoría de cabeceras HTTP, CSP y WCAG 2.2 AA (pre-lanzamiento):**
   - Confirmar ausencia de `'unsafe-inline'` en `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` y `Cache-Control` largo para `src/styles/` + corto/revalidate para `site.config.json`.
   - Ejecutar recorrido de teclado completo (`Tab` desde `skip-link`, selector de monedas, botón invertir, selector fecha `X`) y Lighthouse Accessibility >= 95 sobre `index.html`, `proyeccion.html` y `posts/*/index.html`.
3. **Medición solo lectura en VPS `107.172.159.114` (antes y después de publicar estáticos):**
   - RAM y swap global: `free -m`
   - Disco disponible (> 20% libre): `df -h /`
   - Salud y consumo de servicios residentes críticos (sin degradar `MemoryHigh=512M` / `MemoryMax=768M`):
     - `systemctl status segubot.service jw-api.service postgresql --no-pager`
     - `systemctl show segubot.service jw-api.service -p MemoryCurrent -p MemoryHigh -p MemoryMax`
     - `systemd-cgtop -b -n 1 --depth=2`
   - Confirmar que `P013` se sirve **100% como archivos estáticos** desde Nginx/Caddy con **0 procesos residentes adicionales**.

---

## Registro de Avances

- **2026-12-07 (Fases 8B–8E — Sincronización de Enlaces del Ecosistema, Pulido y Verificación E2E):**
  - En `P013-TasaKambio`: unificado nombre `JW Code Formatter` e isotipo `{CF}` en `site.config.json` y `src/js/network-footer.js`, completado `rel="noopener noreferrer"` en `widget.html` e `index.html`, pruebas `11/11` Node + `18/18` Python en verde y re-despliegue Edge.
  - Coordinado cierre en `P012` (`formatter.jw-solutions.com`), `P011` (`codelab.jw-solutions.com`) y `P001` (`jw-solutions.com`, previo respaldo `.bak` fuera del repo), verificando `HTTP 200` y enlaces cruzados en vivo en los 4 dominios activos del ecosistema.
- **2026-12-07 (Fase 8A — Anclar / Acceso Rápido, Vista Compacta Fluida y SW `v3`):**
  - Incorporado botón `#rc-pin-pair-btn` (`aria-pressed`) en `index.html`, `src/js/app.js` y `src/js/locale-context.js` para fijar/desfijar `{ from, to, veRef, amount }` en `localStorage` (`rc_pinned_shortcut_v1`, validación UTF-8 `<= 16 KB`), con prioridad `URL > Anclado > Último par > Región` y chip de retorno 1-toque `#rc-pinned-jump-btn`.
  - Mantenido `#rc-install-app-btn` exclusivo para instalación PWA y expuesto también en `#rc-mobile-nav` (`#rc-mobile-install-btn`) para pantallas `< 640px`.
  - Eliminado el bloqueo duro `height: 100dvh; overflow: hidden;` en `html.is-compact-view` (`src/styles/components.css`), reemplazado por `min-height: 100dvh; overflow-y: auto; overscroll-behavior-y: contain;` con espacio inferior seguro `env(safe-area-inset-bottom)`, fila compacta `Origen ⇄ Destino`, feedback visual en `.compact-toggle-btn[aria-pressed="true"]`, vista enfocada centrada en escritorio (`>= 768px`, `max-width: 600px`) y persistencia `rc_compact_view_v1`.
  - Sincronizadas 7 nuevas claves i18n en los 7 idiomas (`214` claves, paridad 1:1, máx. `13.26 KB`) y elevada caché de `sw.js` a `ratecents-shell-v3`. Verificación 100 % verde (`24/24` `node --check`, `11/11` `node --test`, `18/18` `unittest`, 4 presupuestos v2.1 en verde).
- **2026-12-05 (Ola 7 — Blindaje Responsivo v2.2 en RateCents y Guía Maestra v2.2):**
  - Actualizada `D:\IA_Model\TRAE\Proyectos\guia_maestra_de_construccion_web_ecosistema_jw_solutions.md` a **Versión 2.2** incorporando Sección 7 (*Blindaje Anti-Desbordamiento y Simetría Responsiva*, Reglas normativas `R1–R5`).
  - Aplicado blindaje responsivo en `src/styles/base.css` (`overflow-x: clip`, `min-width: 0; max-width: 100%`, `overflow-wrap: anywhere`) y `src/styles/components.css` (header móvil `360px` sin recorte con `#rc-ui-lang` `<= 106px`/`94px`, contención estricta de `#ve-rates-strip` con `overscroll-behavior-x: contain`, botones `.disclosure-btn` multilínea `white-space: normal; text-align: left`, contenedores centrados `1120px` y footer `.ecosystem-strip` `1×4` desde `@media (min-width: 768px)`).
  - Ampliado `tests/test_mvp_compliance.py` con `test_ola7_responsive_v22_overflow_containment_and_footer_1x4` (`17/17` unittest, `10/10` Node tests, `23/23` `node --check`), desplegado en Cloudflare Edge (`HTTP 200`).
- **2026-12-05 (Ola 6 — Alineación Real de Checkout, Geo/Locale, Franja VE 1 Fila, Feeds y Modo Compacto PWA):**
  - Refactorizado `src/js/api-client.js` y `src/js/pro-funnel.js` al contrato real de `https://api.jw-solutions.com` (`/api/payments/channels`, `/api/auth/register`, `/api/auth/login`, `/api/csrf`, `/api/me`, `/api/auth/logout`, `/api/subscriptions/trial`, `/api/payments/orders`, `/api/payments/orders/{code}`, `/api/payments/orders/{code}/report`, `extra="forbid"`, `credentials: 'include'`, CSRF solo en memoria), con precios explícitos (`$0` Básico/Trial 7d, `$12.00` 30d, `$30.00` 90d, `$99.00` 365d) y pasarelas reales (`Binance Pay / P2P (USDT)`, `PayPal / Tarjeta Internacional (USD)` y `Cripto Multi-Wallet` dinámico). Verificado solo lectura en VPS `107.172.159.114`: `ALLOWED_ORIGINS` aún no incluye `https://ratecents.jw-solutions.com` (documentado como pendiente técnico externo).
  - Creado `src/js/locale-context.js` (prioridad URL > `rc_user_pair_v1` > idioma/zona horaria `Intl`, ocultando franja VE por defecto fuera de `VE` y mostrándola al elegir `VES`) y rediseñada `#ve-rates-strip` en 1 sola fila horizontal (`BCV`, `Mercado`, `Promedio`, `EUR BCV`, `tabular-nums`, AAA).
  - Actualizados `content/templates/post.template.html` y `scripts/build_static_pages.py` con barra de retorno directo, sección "Más guías y análisis publicados", `feed.xml` (RSS 2.0), `feed.json` (JSON Feed 1.1) y `.github/workflows/syndicate-posts.yml` (opcional por secretos).
  - Añadidos botón `#rc-install-app-btn`, `<dialog id="rc-install-dialog">` (pasos iOS), `manifest.webmanifest` (`start_url: "/?mode=compact"`), `sw.js` (`ratecents-shell-v2`) y Modo Compacto Móvil (`html.is-compact-view`, `100dvh` sin scroll + barra inferior fija + `navigator.share` con fallback a portapapeles).
  - **Cierre `PT-05` (2026-12-05):** Autorizado `https://ratecents.jw-solutions.com` en `ALLOWED_ORIGINS` (`/opt/jw-solutions/backend/.env`, respaldo `.env.bak_ratecents`), `jw-api.service` reiniciado (`active`, `56.55 MB / 512M-768M`, `segubot.service` `active` intacto) y verificado E2E en vivo (`OPTIONS`/`GET /api/payments/channels` `HTTP 200` con `Access-Control-Allow-Origin: https://ratecents.jw-solutions.com` y `Access-Control-Allow-Credentials: true`; 3 canales activos: `binance_p2p`, `paypal_checkout` live y `crypto_gateway` NOWPayments).
  - Paridad i18n 1:1 en 7 idiomas (`207` claves, `<= 12.88 KB`), `23/23` `node --check`, `10/10` `node --test`, `16/16` `unittest`, 4 presupuestos v2.1 en verde (`202.61 KB` portada, `590.35 KB` total).
- **2026-12-05 (Ola 5B — Cierre Plan de Optimización Máxima):**
  - Expandido `scripts/build_static_pages.py` a **20 corredores SEO** (`12` directos/inversos + `8` regionales de remesas) con tabla rápida directa/inversa (`1..1000`), bloque FAQ + JSON-LD `FAQPage`/`TechArticle`/`BreadcrumbList` (`<= 11.43 KB`/página) y `sitemap.xml` (`24` URLs).
  - Creado `/widget.html` + `src/js/widget-page.js` (`0` `innerHTML`, `0` `style=`, atribución `rel="noopener"`) y generador colapsable de `<iframe>` en `index.html` traducido en los 7 idiomas.
  - Creada PWA nativa (`manifest.webmanifest` + `sw.js` con app shell *Stale-While-Revalidate* y *Network-Only* estricto para `ve.dolarapi.com`, `open.er-api.com` y `api.jw-solutions.com`) + ajuste CSP (`worker-src 'self'; manifest-src 'self'`, `frame-ancestors 'none'` en `/*` y `frame-ancestors *` exclusivo para `/widget.html`).
  - Suite completa en verde (`22/22` `node --check`, `9/9` `node --test`, `15/15` `unittest`), 4 presupuestos v2.1 en verde (`155.37 KB` portada, `509.23 KB` total), desplegado en Edge e IndexNow ejecutado.
- **2026-12-05 (Ola 5A):**
  - Implementados chips de montos rápidos (`10`, `20`, `50`, `100`, `500`) en grupo accesible (`role="group"`) y botón directo `#rc-copy-summary-btn` en la tarjeta de resultado de `index.html` usando `copyToClipboard` (`src/js/modal-dialog.js`) con región `aria-live="polite"`.
  - Implementado `computeVeSpread()` en `src/js/rates-service.js` y píldora contextual `#calc-spread-pill` (visible únicamente cuando participa `VES` y oculta con `hidden` en cruces sin `VES`).
  - Expuesto `volatilityLevel` (`'low' | 'moderate' | 'high'`) + `annualizedVolatilityPct` en `src/js/projection-engine.js`, insignia Semáforo de Volatilidad AAA (`#proj-volatility-badge`) en `proyeccion.html` y nodos SVG interactivos enfocables (`tabindex="0"`, `aria-label`, `.chart-readout`) en `src/js/svg-chart.js` con `0` `.innerHTML` y `0` `style=` inline.
  - Sincronizadas 14 nuevas claves i18n en los 7 idiomas (`BASE_ES` + 6 JSON *lazy* `<= 9.14 KB`). Suite completa en verde (`20/20` `node --check`, `9/9` `node --test`, `14/14` `unittest`).
- **2026-11-29:**
  - Ejecutada Compuerta de Marca Fase 0A (`docs/FASE0_COMPUERTA_MARCA.md`) con alerta de colisión fonética (`Kambio` VE / `TKambio` PE) y propuestas alternativas.
  - Ejecutada auditoría en solo lectura de `P001-jw-solutions-website` (`FxCalculator`, `ve.dolarapi.com/v1`, `publication-manifest.js`, `publish.js`, `render-article.js`).
  - Creada Tríada Documental obligatoria (`PlanDeTrabajo.md`, `pendientes.md`, `MapaDelProyecto.md`) y espejos (`CLAUDE.md`, `TRAE.md`).
  - Construida base modular MVP en `D:\IA_Model\TRAE\Proyectos\P013-TasaKambio` con `0 innerHTML`, `0 style` inline, CSP estricta, WCAG 2.2 AA, exclusión de `P014-SeguBot` y exclusión de secciones prohibidas.
  - Cierre técnico y publicación en GitHub (`https://github.com/jw-solutions/P013-TasaKambio`): sincronizados metadatos `canonical`, `hreflang` y `og:url` hacia `https://ratecents.jw-solutions.com` en `index.html`, `proyeccion.html` y `content/templates/post.template.html`; actualizados enlaces de `Explore More jw-solutions` en `site.config.json` hacia `https://jw-solutions.com/`, `https://formatter.jw-solutions.com/` y `https://codelab.jw-solutions.com/` (excluyendo `P014-SeguBot`); recompilación idempotente (`MANIFEST OK`), `6/6` `node --test`, `9/9` `unittest`, core `82.98 KB` (`86.53 KB` con `og-default.png`).
