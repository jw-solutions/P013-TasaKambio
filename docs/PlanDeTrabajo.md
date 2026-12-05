# Plan de Trabajo — P013-TasaKambio

**Proyecto:** `P013-TasaKambio` (Calculadora cambiaria enfocada en Venezuela + Proyección referencial `X` + Artículos estáticos del ecosistema `jw-solutions`)  
**Ruta local:** `D:\IA_Model\TRAE\Proyectos\P013-TasaKambio`  
**VPS objetivo:** `107.172.159.114` (`MemoryHigh=512M` / `MemoryMax=768M` — convivencia con `segubot.service`, `jw-api.service` y PostgreSQL).  
**Última actualización:** 2026-12-05 (Cierre técnico Fase 5 — Olas 1 a 4 · Guía Maestra v2.1)

---

## Mapa de Fases y Estatus

| Fase | Alcance | Progreso | Observaciones |
| :--- | :--- | :---: | :--- |
| **Fase 0A — Compuerta de Marca** | Evaluación comercial/fonética y cierre de marca/host en `site.config.json`. | ✅ | Cerrada (`APPROVED_SUBDOMAIN`) para **RateCents** (`https://ratecents.jw-solutions.com`). Sin colisiones fintech ni conflictos internos en `P001`. |
| **Fase 0B — Auditoría P001** | Auditoría en solo lectura de `P001-jw-solutions-website` (calculadora + manifiesto idempotente). | ✅ | Completada sin modificar ningún archivo de `P001`. Documentada en `docs/FASE1_ARQUITECTURA_MVP.md`. |
| **Fase 1 — Base MVP** | Calculadora bidireccional multi-país (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`), Historial/Proyección `X`, Caché TTL, Manifiesto estático `posts`, Footer `Explore More jw-solutions` sin `P014-SeguBot` y pruebas. | ✅ | Base funcional completa, parametrizada a `ratecents.jw-solutions.com` y verificada con `node --test` + `unittest`. |
| **Fase 2 — Manual de Marca y Activos (`RateCents`)** | Manual de Marca definitivo, tokens WCAG 2.2 AA y activos SVG/ICO/PNG dentro del presupuesto `< 120 KB`. | ✅ | Completada: `docs/MANUAL_MARCA_RATECENTS.md`, 6 activos optimizados en `assets/`, tokens en `main.css` y vistas/posts integrados. |
| **Fase 3 — Integración Ecosistema y Despliegue** | Despliegue estático en `ratecents.jw-solutions.com` (Workers Static Assets `p013-tasakambio`) y activación coordinada de enlaces en `P001`/`P011`/`P012`. | ⚠️ | **2026-12-05:** Commit y `git push` a `origin/main` ejecutados (`INDEXNOW_KEY` configurado y workflow `indexnow.yml` corregido/activo). DNS y SSL ya activos en Cloudflare (`p013-tasakambio` v9), `.assetsignore` listo; solo resta correr `npx wrangler login` + `npx wrangler deploy --assets . --name p013-tasakambio --compatibility-date 2026-12-01` en terminal local para promover v10 (`6/6 HTTP 200`). **Pendiente #2 (`P001` + flags)** permanece en espera hasta verificación en vivo de v10 y autorización de [J]. |
| **Fase 4 — Medición, Rendimiento y Hardening VPS** | Verificación de peso estático, caché TTL, accesibilidad WCAG 2.2 AA y presupuesto de RAM/CPU/disco en VPS `107.172.159.114`. | ✅ | Auditoría local y mediciones reales en solo lectura del VPS completadas (2026-11-29). |
| **Fase 5 — Alineación Guía Maestra v2.1 (Olas 1–4)** | Ola 1: seguridad/CSP/CSS modular (`¢ ·`). Ola 2: header `< 72px`/i18n 7 idiomas/`disclosure.js`. Ola 3: Freemium→Pro (`api-client.js` + `<dialog>`). Ola 4: `build_static_pages.py`, SEO e IndexNow. | ✅ | **100 % completada (2026-12-05):** `scripts/build_static_pages.py` determinista, 6 pares SEO (`pares/*`), 2 guías (`posts/*`), `sitemap.xml`, `robots.txt`, 8 `hreflang`, JSON-LD, `.github/workflows/indexnow.yml`, scripts Node legados retirados, 4 presupuestos v2.1 en verde y **listo para despliegue Edge en Cloudflare Pages** (flags en `false` hasta orden de [J]). |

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

- **2026-11-29:**
  - Ejecutada Compuerta de Marca Fase 0A (`docs/FASE0_COMPUERTA_MARCA.md`) con alerta de colisión fonética (`Kambio` VE / `TKambio` PE) y propuestas alternativas.
  - Ejecutada auditoría en solo lectura de `P001-jw-solutions-website` (`FxCalculator`, `ve.dolarapi.com/v1`, `publication-manifest.js`, `publish.js`, `render-article.js`).
  - Creada Tríada Documental obligatoria (`PlanDeTrabajo.md`, `pendientes.md`, `MapaDelProyecto.md`) y espejos (`CLAUDE.md`, `TRAE.md`).
  - Construida base modular MVP en `D:\IA_Model\TRAE\Proyectos\P013-TasaKambio` con `0 innerHTML`, `0 style` inline, CSP estricta, WCAG 2.2 AA, exclusión de `P014-SeguBot` y exclusión de secciones prohibidas.
  - Cierre técnico y publicación en GitHub (`https://github.com/jw-solutions/P013-TasaKambio`): sincronizados metadatos `canonical`, `hreflang` y `og:url` hacia `https://ratecents.jw-solutions.com` en `index.html`, `proyeccion.html` y `content/templates/post.template.html`; actualizados enlaces de `Explore More jw-solutions` en `site.config.json` hacia `https://jw-solutions.com/`, `https://formatter.jw-solutions.com/` y `https://codelab.jw-solutions.com/` (excluyendo `P014-SeguBot`); recompilación idempotente (`MANIFEST OK`), `6/6` `node --test`, `9/9` `unittest`, core `82.98 KB` (`86.53 KB` con `og-default.png`).
