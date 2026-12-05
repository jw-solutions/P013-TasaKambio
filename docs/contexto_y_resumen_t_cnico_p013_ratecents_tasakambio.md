# Resumen Ejecutivo y Contexto Técnico: P013-TasaKambio (RateCents)

## 1. Identidad, Dominio e Infraestructura
- **Proyecto:** `P013-TasaKambio`
- **Marca Comercial:** RateCents
- **Ruta Local:** `D:\IA_Model\TRAE\Proyectos\P013-TasaKambio`
- **Repositorio GitHub:** `https://github.com/jw-solutions/P013-TasaKambio.git` (rama `main`, último commit `80241c2`)
- **Dominio en Producción:** `https://ratecents.jw-solutions.com/` (activo en `HTTP 200`)
- **Alojamiento:** Cloudflare Workers con Static Assets (`p013-tasakambio`, Custom Domain activo con certificado Edge válido hasta `2027-02-27`, registros DNS gestionados en Cloudflare).
- **Huella en VPS (`107.172.159.114`):** `0 MB` adicionales (despliegue 100% estático/cliente; respeta `MemoryHigh=512M` / `MemoryMax=768M`).

---

## 2. Arquitectura Funcional e Implementaciones
1. **Calculadora Multi-Moneda (Núcleo MVP):**
   - Conversión bidireccional centrada en Venezuela (`VES` + `USD`) y mercados prioritarios escalables por configuración: `EUR` (España), `COP` (Colombia), `CLP` (Chile) y `PEN` (Perú).
   - Trazabilidad explícita por moneda (`live`, `base`, `fallback`) y gestión de caché ligera con TTL (`live-network`, `fresh-cache`, `throttled-cache` de 2 min, `stale-cache`, `fallback-local`).
   - Exclusiones cumplidas: `0` secciones equivalentes a `tasas-de-cambio-bcv-hoy` o `comision-para-retiro-de-dolares-en-bancos`.
2. **Historial y Proyección a Fecha Futura `X` (`/proyeccion.html`):**
   - Vista resumida de tendencia en la portada (`index.html`).
   - Vista profunda dedicada (`/proyeccion.html` / `/proyeccion`) con selector de fecha futura, validación estricta de calendario (`toUtcMidnightMs()`), 3 escenarios de referencia (`Conservador`, `Base`, `Superior`) y tabla de 6 horizontes.
   - Separación estricta entre lógica matemática (`calculator-engine.js`) y explicación narrativa (`projection-narrative.js`), con aviso visible de carácter estimativo/informativo (no asesoría financiera) en vistas y artículos.
3. **Generador Estático de Artículos (`posts/`):**
   - Compilador estático e idempotente (`scripts/build-posts.js`) con verificación de integridad (`scripts/posts-manifest.js verify` → `MANIFEST OK`).
   - Artículos semilla vinculados al ecosistema `jw-solutions`: `control-flujo-multimoneda-pymes` y `estandarizar-codigo-dax-sql-python-equipos`.
   - Metadatos SEO completos (`canonical`, `hreflang="es"`, `hreflang="x-default"`, `og:url`, `og:image`, JSON-LD) generados desde `site.config.json`.
4. **Ecosistema (`Explore More jw-solutions`):**
   - Enlaces activos hacia `https://jw-solutions.com/`, `https://formatter.jw-solutions.com/` y `https://codelab.jw-solutions.com/`.
   - `P014-SeguBot` (`segubot.jw-solutions.com`) estrictamente excluido (`0` menciones en código, JSON público, HTML y posts).

---

## 3. Seguridad, Calidad y Métricas Verificadas
- **Cabeceras HTTP (`_headers`):** CSP estricta sin `'unsafe-inline'`, `frame-ancestors 'none'` en cabecera HTTP (retirado de `<meta>` HTML para evitar avisos de consola), HSTS (`Max-Age: 12 meses`, `includeSubDomains`, `No-Sniff`).
- **Higiene de Código:** `0` `.innerHTML` inseguro, `0` `style="..."` inline, `0` secretos o PII, accesibilidad WCAG 2.2 AA.
- **Peso Estático:** `82.98 KB` en el core crítico (`21` archivos) / `86.53 KB` total con `og-default.png` (muy por debajo del límite de `120 KB`).
- **Suites de Pruebas:**
  - `node --test tests/engines.test.mjs`: `6/6` superadas.
  - `python -B -m unittest discover -s tests`: `9/9 OK`.

---

## 4. Historial de Commits Relevantes (`origin/main`)
- `9ae8091`: Lanzamiento inicial alineado con `ratecents.jw-solutions.com` y bloque `Explore More jw-solutions`.
- `b05b2a0`: Paso de `site.config.json` a `"environment": "production"`, activación de flags (`p013SelfActive: true`, `outboundToP013Enabled: true`), limpieza de referencias internas y creación de `_headers`.
- `80241c2`: Limpieza de `frame-ancestors 'none'` en `<meta>` CSP de plantillas y páginas compiladas (conservado en `_headers`).

---

## 5. Estado Actual y Reglas Permanentes
- **Estado:** Desplegado y verificado en vivo (`HTTP 200` en `/`, `/proyeccion` y `/posts/*`).
- **Reglas a mantener en futuras iteraciones:**
  1. Mantener `0 MB` de carga en el VPS `107.172.159.114` (`MemoryMax=768M`).
  2. No incluir nunca a `P014-SeguBot` hasta autorización expresa.
  3. Mantener el aviso de no asesoría financiera en toda vista o artículo de proyección.