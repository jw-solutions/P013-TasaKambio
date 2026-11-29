# Fase 1 — Especificación Técnica, Auditoría P001 y Arquitectura MVP

**Proyecto:** `P013-TasaKambio`  
**Fecha:** 2026-11-29  
**Entorno objetivo de despliegue:** VPS `107.172.159.114` (`MemoryHigh=512M` / `MemoryMax=768M`, convivencia con `segubot.service`, `jw-api.service` y PostgreSQL).

---

## 1. Hallazgos de Auditoría en Solo Lectura de `P001-jw-solutions-website`

*(Auditoría ejecutada estrictamente en modo solo lectura; cero archivos modificados en `P001`.)*

### 1.1 Calculadora de Cambio Monetario (`P001/index.html` + `P001/script.js`)
- **Ubicación:** `index.html#L1225-L1308` y `script.js#L1036-L1260` (`FxCalculator` IIFE).
- **Arquitectura:** 100% cliente en Vanilla JS, sin frameworks ni dependencias npm. Renderizado DOM seguro mediante `document.createElement` + `textContent` (`0 innerHTML`).
- **Fuente de datos:** `https://ve.dolarapi.com/v1` (configurada en `data-api-url`). Consume en paralelo:
  - `GET /dolares` → `fuente === "oficial"` (Oficial BCV) y `fuente === "paralelo"` (Binance P2P).
  - `GET /euros` → `fuente === "oficial"` (Euro BCV).
  - `avg`: calculado en cliente como media aritmética si las 3 lecturas en vivo son válidas (`hits === 3`).
- **Resiliencia:** `AbortController` con timeout de 9s, fallback determinista `demoRates()` y parser numérico `es-VE` (soporta coma decimal y punto de miles).
- **Oportunidades de mejora heredadas a `P013`:**
  1. `P001` usa `cache: 'no-store'` sin caché local ni TTL; en `P013` se implementa **`CacheManager` con TTL (15 min tasas / 60 min historial), throttling (2 min) y `stale-while-revalidate` (24 h)**.
  2. `P001` usa `card.style.setProperty('--fx-accent', d.accent)`; en `P013` se elimina todo uso de `.style` inline y se reemplaza por atributos semánticos CSS (`data-ref="bcv"`).
  3. `P001` solo soporta `USD/EUR ↔ VES`; en `P013` se generaliza a **calculadora bidireccional multi-país/moneda** (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`) dirigida por `site.config.json`.

### 1.2 Generación Automática de Artículos y Manifiesto Idempotente (`P001/scripts/` + `P001/content/`)
- **Manifiesto idempotente (`scripts/publication-manifest.js` + `content/publication-manifest.json`):**
  - Cero dependencias externas (Node >= 18).
  - Escritura atómica (`.tmp` + `fs.renameSync`).
  - Máquina de estados por artículo: `COMPILED → COMMITTED → DEPLOYED | FAILED`.
  - Estado de notificación independiente: `PENDING | NOTIFIED | FAILED | SKIPPED` con `event_id` determinista.
  - CLI de verificación (`show`, `set`, `verify`) que detecta slugs/event_ids duplicados y transiciones inválidas.
- **Compilación estática (`content/publish.js` + `content/render-article.js` + `content/config.json`):**
  - Borradores en JSON plano (sin HTML ni Markdown), validados por esquema (`validateDraft`), compilados a HTML estático escapado (`esc()`), con verificación de `<link rel="canonical">`, marcadores `{{...}}` resueltos y `sitemap.xml` sincronizado.
  - Ciclo de vida no destructivo: `draft → published → archived` (conserva URLs al salir de portada).
- **Adaptación a `P013`:** Se replica el patrón exacto en `scripts/posts-manifest.js`, `scripts/build-posts.js`, `content/posts-manifest.json`, `content/posts-config.json` y `content/templates/post.template.html`, añadiendo:
  - Bloqueo explícito de slugs de secciones excluidas (`tasas-de-cambio-bcv-hoy`, `comision-para-retiro-de-dolares-en-bancos`).
  - Guardas anti-PII y anti-secretos en el compilador estático.
  - Pilares temáticos orientados a los **proyectos activos de `jw-solutions`** (excluyendo estrictamente `P014-SeguBot`).

---

## 2. Arquitectura del MVP y Protección de RAM en VPS (`107.172.159.114`)

- **Cero proceso backend residente adicional:** Todo el sitio MVP (calculadora, historial/proyección ligera, artículos estáticos `posts/`) se sirve como **archivos estáticos** vía Nginx/Caddy (consumo adicional de RAM en el VPS: **~0 MB**, protegiendo `segubot.service`, `jw-api.service` y PostgreSQL bajo `MemoryHigh=512M` / `MemoryMax=768M`).
- **Consultas espaciadas y caché con TTL:**
  - `ratesTtlMs = 900_000` (15 min): evita saturar APIs externas y reduce latencia.
  - `minRefreshIntervalMs = 120_000` (2 min): impide ráfagas de recarga manual.
  - `staleWhileRevalidateMs = 86_400_000` (24 h): degradación elegante si una API cae temporalmente.
- **Escalabilidad multi-país por configuración:** Agregar un país/moneda nuevo requiere únicamente añadir un objeto en `site.config.json → markets.currencies` sin modificar `calculator-engine.js`.

---

## 3. Modelo de Historial y Proyección a Fecha Futura `X`

### 3.1 Separación Estricta de Responsabilidades
1. **Capa Matemática Determinista (`src/js/projection-engine.js`):**
   - Entrada: serie histórica ordenada `[{ date, rate }]`, fecha futura `X` (horizonte `1..180` días) y parámetros de `site.config.json`.
   - Cálculo ligero $O(n)$ en cliente:
     - Retornos logarítmicos diarios $r_t = \ln(P_t / P_{t-1})$.
     - Deriva media diaria $\mu$ amortiguada por `dampingFactor` ($0.85$) para evitar explosiones exponenciales irreales en horizontes largos.
     - Volatilidad histórica diaria $\sigma$ (desviación estándar muestral de $r_t$).
     - Tres escenarios a horizonte $h$ días:
       - **Base:** $P_0 \cdot \exp(\mu_{\text{amort}} \cdot h)$
       - **Conservador (banda baja):** $P_0 \cdot \exp(\mu_{\text{amort}} \cdot h - 0.85 \cdot \sigma \cdot \sqrt{h})$
       - **Optimista / Estrés alcista (banda alta):** $P_0 \cdot \exp(\mu_{\text{amort}} \cdot h + 0.85 \cdot \sigma \cdot \sqrt{h})$
   - Reproducible 100%, auditable y con pruebas unitarias deterministas.
2. **Capa de Explicación Narrativa (`src/js/projection-narrative.js`):**
   - Completamente desacoplada del motor matemático.
   - Genera resumen legible local a partir de la salida estructurada del motor + expone un payload JSON estandarizado (`buildAiNarrativePayload`) para enriquecimiento futuro opcional con IA externa (Gemini API en proceso batch/estático, nunca inferencia local en VPS).
   - Adjunta obligatoriamente el **aviso visible de carácter estimativo/informativo (no asesoría financiera)**.

---

## 4. Exclusiones Obligatorias y Seguridad Transversal

- **Secciones prohibidas (validadas por configuración y tests):**
  - `tasas-de-cambio-bcv-hoy`
  - `comision-para-retiro-de-dolares-en-bancos`
- **Aislamiento de ecosistema:**
  - `P014-SeguBot` excluido de `Explore More jw-solutions` y de los pilares de `posts`.
  - Enlaces hacia `P013-TasaKambio` desactivados (`p013SelfActive: false`, `outboundToP013Enabled: false`) hasta cierre de Fase 0A.
- **Seguridad y Accesibilidad:**
  - `0 innerHTML` inseguro en todo el proyecto.
  - `0 style="..."` inline en HTML y JS.
  - CSP estricta sin `'unsafe-inline'`.
  - Accesibilidad **WCAG 2.2 AA** (skip-link, foco visible, contraste >= 4.5:1, `aria-live`, etiquetas explícitas).
