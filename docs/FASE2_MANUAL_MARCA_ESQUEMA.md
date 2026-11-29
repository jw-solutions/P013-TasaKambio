# Plan y Esquema de Ejecución — Fase 2: Manual de Marca y Activos Gráficos (`RateCents` / `P013`)

**Estado:** ⏳ **HABILITADA PARA EJECUCIÓN (Siguiente Turno)**  
**Marca comercial aprobada:** **RateCents** (`ratecents.jw-solutions.com`)  
**Compuerta de Marca:** ✅ `brandGateStatus: "APPROVED_SUBDOMAIN"`  
**Regla de presupuesto:** Los activos del core crítico (HTML + CSS + JS + `site.config.json` + SVG de marca + `posts/`) deben mantenerse **estrictamente `< 120 KB`** sin compresión (línea base actual: ~82 KB → margen disponible ~38 KB para activos críticos).

---

## 0. Plan Concreto de Ejecución de Fase 2 (Siguiente Turno)

1. **Redacción del Manual de Marca definitivo (`docs/MANUAL_MARCA_RATECENTS.md`):**
   - Posicionamiento de **RateCents** (*precisión cambiaria al centavo* para Venezuela y corredor LATAM/Europa), voz/tono y relación con `Explore More jw-solutions`.
   - Definición final de paleta cromática con matriz de contraste verificada **WCAG 2.2 AA** (`>= 4.5:1` texto normal, `>= 7:1` cifras, `>= 3:1` componentes/foco).
   - Reglas del isotipo/wordmark, variantes (claro/oscuro/monocromo), área de respeto y Do's & Don'ts.
2. **Generación de activos vectoriales/raster optimizados (`assets/brand/` y `assets/icons/`):**
   - `assets/brand/favicon.svg` (`<= 2 KB`), `assets/brand/favicon.ico` (`<= 4 KB`), `assets/brand/wordmark.svg` (`<= 4 KB`), `assets/brand/apple-touch-icon.png` (`<= 12 KB`), `assets/icons/currencies.svg` (`<= 6 KB`) y `assets/brand/og-default.png` (`<= 65 KB`, fuera del core crítico).
3. **Aplicación de tokens de marca en UI (`src/styles/main.css`, `index.html`, `proyeccion.html`, `post.template.html`):**
   - Integración 100% vía CSS externo (`0 style="..."` inline, `0 innerHTML` inseguro, CSP sin `'unsafe-inline'`), `font-variant-numeric: tabular-nums` y favicons/OpenGraph enlazados.
4. **Verificación de cierre de Fase 2:**
   - Recompilar `posts/` (`build-posts.js` + `posts-manifest.js verify`), pasar `node --test` y `python -m unittest`, y verificar presupuesto `< 120 KB`.

---

## 1. Estructura del Manual de Marca Definitivo (`RateCents`)

1. **Identidad y Posicionamiento:**
   - Nombre comercial definitivo (`brand.workingName` en `site.config.json`) y dominio oficial (`brand.domain`).
   - Propuesta de valor: claridad cambiaria multi-país centrada en Venezuela (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`) + proyección estadística transparente (informativa, no asesoría financiera).
   - Voz y tono: técnico, sobrio, verificable y directo (cero lenguaje especulativo o alarmista).
   - Relación con el ecosistema **JW Solutions**: marca independiente respaldada por la red `Explore More jw-solutions`.
2. **Arquitectura del Logotipo y Variantes:**
   - **Isotipo:** símbolo geométrico minimalista en SVG puro (legible desde `16×16 px` en favicon hasta `512×512 px` en PWA/OG).
   - **Wordmark:** versión horizontal principal + versión compacta para móvil (`< 360 px`).
   - **Variantes obligatorias:** fondo claro (principal), fondo oscuro (`#0F172A`), monocromo negro y monocromo blanco.
   - **Área de respeto y tamaño mínimo:** margen mínimo igual a la altura `x` del wordmark; ancho mínimo digital `110 px`.
   - **Do's & Don'ts:** prohibido deformar proporciones, aplicar sombras difusas que degraden legibilidad, usar colores fuera de paleta o mezclar con simbología de entidades bancarias oficiales (evitar confusión con BCV u otros bancos).

---

## 2. Sistema Cromático y Reglas WCAG 2.2 AA

Todos los tokens cromáticos finales se definirán exclusivamente como variables CSS en `src/styles/main.css` (`0 style="..."` inline, CSP sin `'unsafe-inline'`).

| Token Semántico | Uso Previsto | Contraste Mínimo WCAG 2.2 AA |
| :--- | :--- | :---: |
| `--bg-page` / `--bg-surface` | Lienzo principal y tarjetas de tasas | Base neutra clara de alta legibilidad |
| `--text-primary` sobre `--bg-surface` | Valores de tasa, encabezados y montos | **>= 7:1** (objetivo AAA en cifras) |
| `--text-secondary` / `--text-muted` | Metadatos, etiquetas de fecha/fuente | **>= 4.5:1** (estricto AA) |
| `--accent-primary` + texto blanco | CTA principal (`Invertir`, `Abrir proyección X`, foco) | **>= 4.5:1** en botón y **>= 3:1** en borde/foco |
| `--ref-bcv`, `--ref-eur`, `--ref-p2p`, `--ref-avg` | Acentos de tarjetas de referencia VE (`data-ref="..."`) | **>= 3:1** contra superficie (nunca comunicar estado solo por color) |
| `--scenario-conservative`, `--scenario-base`, `--scenario-optimistic` | Curvas y bandas SVG de proyección `X` | **>= 3:1** + diferenciación por patrón de trazo (`stroke-dasharray`) |
| `--warning-bg` / `--warning-text` | Aviso obligatorio de carácter estimativo (no asesoría financiera) | **>= 4.5:1** (visible sin desplazamiento en `proyeccion.html`) |

---

## 3. Tipografía y Presupuesto de Rendimiento

- **Opción A (Preferida por rendimiento extremo / 0 KB red):** pila del sistema moderna (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`) con `font-variant-numeric: tabular-nums` para alineación limpia de cifras decimales.
- **Opción B (Fuente web autoalojada si [J] aprueba branding tipográfico):** máximo 1 familia en formato `.woff2` subsetted (`latin`), `font-display: swap`, servida desde `'self'` (sin Google Fonts externo que degrade privacidad/latencia en Venezuela), peso máximo **<= 28 KB**.

---

## 4. Inventario de Activos Gráficos Requeridos y Presupuesto de Peso

*(Presupuesto pensado para mantener el core estático `< 120 KB` y proteger el VPS `107.172.159.114` bajo `MemoryHigh=512M` / `MemoryMax=768M`.)*

| Activo | Ruta Planificada | Formato | Dimensiones | Peso Máximo | Estado |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Isotipo / Favicon vectorial | `assets/brand/favicon.svg` | SVG minificado | `viewBox 0 0 32 32` | `<= 2 KB` | 🧊 Bloqueado Fase 0A |
| Favicon legado | `assets/brand/favicon.ico` | ICO (`16/32px`) | `32×32 px` | `<= 4 KB` | 🧊 Bloqueado Fase 0A |
| Icono Apple Touch | `assets/brand/apple-touch-icon.png` | PNG optimizado | `180×180 px` | `<= 12 KB` | 🧊 Bloqueado Fase 0A |
| Wordmark principal | `assets/brand/wordmark.svg` | SVG minificado | Escalable | `<= 4 KB` | 🧊 Bloqueado Fase 0A |
| Tarjeta OpenGraph / Social | `assets/brand/og-default.png` | PNG/WebP | `1200×630 px` | `<= 65 KB` *(fuera del core crítico)* | 🧊 Bloqueado Fase 0A |
| Badges/íconos de monedas (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`) | `assets/icons/currencies.svg` *(sprite único)* | SVG sprite | `24×24 px` | `<= 6 KB` | 🧊 Bloqueado Fase 0A |

---

## 5. Compuerta de Activación

Fase 2 solo se desbloquea cuando se cumplan las 3 condiciones:
1. **[J]** aprueba nombre y dominio definitivo en `docs/FASE0_COMPUERTA_MARCA.md`.
2. `site.config.json` actualiza `brand.workingName`, `brand.domain`, `brand.canonicalBaseUrl` y `brand.brandGateStatus = "APPROVED"`.
3. `node scripts/build-posts.js && node scripts/posts-manifest.js verify` y las suites Node + Python pasan en verde con el nuevo dominio.
