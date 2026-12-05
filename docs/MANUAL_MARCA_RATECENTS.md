# Manual de Marca — RateCents (v2.0 · Identidad `¢ ·`)

**Marca Comercial:** **RateCents**  
**Host Oficial:** `https://ratecents.jw-solutions.com`  
**Ecosistema:** JW Solutions (`+ jw-solutions`)  
**Versión:** 2.0 (Ola 1 — Alineación Guía Maestra v2.1 · 2026-12-05)  
**Estándares Obligatorios:** WCAG 2.2 AA (objetivo **AAA `>= 7:1`**) · `0 style="..."` inline · `0 innerHTML` inseguro · CSP estricta única sin `'unsafe-inline'`.

---

## 1. Esencia de Marca y Posicionamiento

- **Concepto central:** *Precisión cambiaria al centavo* (**Rate + Cents**, evocando exactitud decimal y criterio cambiario).
- **Propuesta de valor:** Calculadora cambiaria bidireccional y proyección referencial transparente enfocada en Venezuela (`VES`, `USD`) y el corredor LATAM/Europa (`EUR`, `COP`, `CLP`, `PEN`), con trazabilidad de fuente, fecha/hora y separación rigurosa entre cálculo matemático y lectura narrativa.
- **Personalidad y tono:** Sobrio, técnico, verificable y directo. Cero sensacionalismo financiero; toda estimación futura porta aviso visible de carácter informativo (**no asesoría financiera**).

---

## 2. Sistema de Logotipo (`¢ ·` — Isotipo y Wordmark)

### 2.1 Isotipo (`assets/brand/favicon.svg`)
- **Geometría oficial:** Contenedor *squircle* oscuro profundo (`#0B0F14`) con borde luminoso esmeralda (`#34D399`), anillo circular interno (`#10B981`), símbolo de centavo **`¢`** en plata metálico (`#E2E8F0`) y **punto decimal esmeralda (`·`)** (`#34D399`) a la derecha.
- Legible desde `16×16 px` hasta `180×180 px` (Apple Touch sin EXIF) y `1200×630 px` (OpenGraph SVG/PNG).

### 2.2 Wordmark (`assets/brand/wordmark.svg`)
- Composición horizontal (`viewBox="0 0 164 32"`): isotipo `¢ ·` (`32×32`) + **`Rate`** en `#F1F5F9` + **`Cents`** en `#34D399` + punto decimal en `#6EE7B7`.
- **Área de respeto mínima:** `0.5×` la altura del isotipo en los cuatro lados.
- **Tamaño mínimo digital:** `116 px` de ancho para el wordmark; por debajo usar únicamente el isotipo.

---

## 3. Paleta Cromática Verificada (`src/styles/tokens.css` — WCAG 2.2 AAA)

Declarada exclusivamente en `src/styles/tokens.css` (`0 style="..."` inline).

| Token CSS | HEX | Rol Semántico | Par Evaluado | Contraste | Nivel |
| :--- | :---: | :--- | :--- | :---: | :---: |
| `--rc-bg` | `#0B0F14` | Lienzo principal oscuro profundo | Base | — | — |
| `--rc-surface` | `#101820` | Superficie de tarjetas, paneles y header | Base elevada | — | — |
| `--rc-surface-elev` | `#16222E` | Inputs, resultados y tarjetas secundarias | Elevación 2 | — | — |
| `--rc-border` | `#243447` | Bordes estructurales | Separación | — | — |
| `--rc-ink` | `#F1F5F9` | Títulos, cifras (`tabular-nums`) y texto primario | sobre `#0B0F14` / `#101820` | **17.54 : 1** / **16.33 : 1** | AAA |
| `--rc-silver` | `#E2E8F0` | Plata metálica (`¢`) y etiquetas destacadas | sobre `#16222E` | **13.08 : 1** | AAA |
| `--rc-ink-secondary` | `#CBD5E1` | Subtítulos, tasas aplicadas y narrativa | sobre `#101820` | **12.05 : 1** | AAA |
| `--rc-ink-muted` | `#9FB0C3` | Metadatos, fechas, caché y ejes SVG | sobre `#101820` | **8.07 : 1** | AAA |
| `--rc-emerald` | `#34D399` | Acento primario *Emerald Cent* (anillo, `·`, foco, CTA) | sobre `#101820` | **9.31 : 1** | AAA |
| `--rc-emerald-bright` | `#6EE7B7` | Hover de enlaces y estado en vivo | sobre `#101820` | **11.74 : 1** | AAA |
| `--rc-cta-ink` | `#06120E` | Texto de botones sobre `--rc-emerald` / `--rc-emerald-hover` | sobre `#34D399` / `#10B981` | **9.93 : 1** / **7.52 : 1** | AAA |
| `--rc-amber` | `#FBBF24` | Segundo acento (`jw-solutions` en footer, proyección SVG) | sobre `#101820` | **10.72 : 1** | AAA |
| `--rc-amber-ink` / `--rc-amber-bg` | `#FDE68A` / `#2B1F09` | Aviso obligatorio (no asesoría financiera) | `#FDE68A` sobre `#2B1F09` | **12.94 : 1** | AAA |
| `--rc-error-ink` / `--rc-error-bg` | `#FECACA` / `#351015` | Errores de validación | `#FECACA` sobre `#351015` | **11.74 : 1** | AAA |

- **Modo Claro Opcional (`[data-theme="light"]`):** `#0B0F14` sobre `#F4F7F6` (**17.83:1 AAA**) y `#065F46` sobre `#FFFFFF` (**7.68:1 AAA**).

---

## 4. Tipografía y Cifras (`tabular-nums`)

- **Pila tipográfica (0 KB de descarga externa):** `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- **Alineación numérica obligatoria:** `font-variant-numeric: tabular-nums` en `.result-box__value`, `.result-box__rate`, `.rate-card__value`, `.scenario-card__value`, `.data-table td` y `.field__control`.

---

## 5. Inventario Oficial de Activos Gráficos

| Activo | Ruta | Formato | Dimensiones | Límite | Metadatos |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Favicon vectorial | `assets/brand/favicon.svg` | SVG | `32×32` (`viewBox`) | `<= 2 KB` | Limpio |
| Favicon clásico | `assets/brand/favicon.ico` | ICO | `32×32` | `<= 4 KB` | Limpio |
| Wordmark oficial | `assets/brand/wordmark.svg` | SVG | `164×32` (`viewBox`) | `<= 4 KB` | Limpio |
| Apple Touch Icon | `assets/brand/apple-touch-icon.png` | PNG | `180×180` | `<= 12 KB` | **0 EXIF** |
| Tarjeta OG vectorial | `assets/brand/og-default.svg` | SVG | `1200×630` (`viewBox`) | `<= 6 KB` | Limpio |
| Tarjeta OG raster | `assets/brand/og-default.png` | PNG | `1200×630` | `<= 65 KB` | **0 EXIF** |
| Sprite de monedas | `assets/icons/currencies.svg` | SVG | `24×24` (6 símbolos) | `<= 6 KB` | Limpio |
