# Registro de Pendientes — P013-TasaKambio

**Última actualización:** 2026-11-29  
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
| `F3-02` | Sincronizar `canonical`/`hreflang`/`og:url` (`ratecents.jw-solutions.com`), alinear `Explore More jw-solutions` (`formatter`/`codelab`), validar suite y subir a `https://github.com/jw-solutions/P013-TasaKambio` | ✅ | Recompilación idempotente (`MANIFEST OK`), `6/6` `node --test`, `9/9` `unittest`, core `82.98 KB` (`86.53 KB` con `og-default.png`), `0` secretos/PII ni `P014-SeguBot`. |

---

## 2. Pendientes Técnicos (Bloqueadores y Siguientes Fases)

| ID | Descripción Técnica | Progreso | Severidad | Acción Requerida |
| :--- | :--- | :---: | :---: | :--- |
| `PT-01` | **Compuerta de Marca (`TasaKambio` → `RateCents`):** resuelta adoptando `RateCents` en `ratecents.jw-solutions.com`. | ✅ | 🟢 | Cerrada (`APPROVED_SUBDOMAIN`). Migración futura a `.com`/`.app` queda lista en 1 línea de `site.config.json`. |
| `PT-02` | **Serie histórica real persistida:** actualmente `rates-service.js` genera serie anclada determinista en cliente hasta conectar cron/snapshot estático `data/history-ve.json`. | ❓ | 🟡 | En Fase 3, generar JSON estático diario ligero fuera del VPS (GitHub Actions) sin proceso residente. |
| `PT-03` | **Activación de enlaces en ecosistema (`P001`, `P011`, `P012`):** desactivados hasta verificar despliegue en vivo de `ratecents.jw-solutions.com`. | 🧊 | 🟢 | Ejecutar solo tras despliegue verificado y autorización expresa de [J] para tocar `P001`. |
| `PT-04` | **Fase 2 (Manual de Marca `RateCents` y activos gráficos WCAG 2.2 AA):** completada y verificada dentro de `< 120 KB`. | ✅ | 🟢 | Manual, 6 activos optimizados y tokens integrados en producción local. |
