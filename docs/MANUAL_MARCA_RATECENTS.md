# Manual de Marca — RateCents (`P013-TasaKambio`)

**Marca Comercial:** **RateCents**  
**Host Oficial:** `https://ratecents.jw-solutions.com`  
**ID Interno de Proyecto:** `P013-TasaKambio`  
**Ecosistema:** JW Solutions (`Explore More jw-solutions`, excluyendo `P014-SeguBot`)  
**Versión:** 1.0 (Fase 2 — 2026-11-29)  
**Estándares Obligatorios:** WCAG 2.2 AA · `0 style="..."` inline · `0 innerHTML` inseguro · CSP estricta sin `'unsafe-inline'`.

---

## 1. Esencia de Marca y Posicionamiento

- **Concepto central:** *Precisión cambiaria al centavo* (**Rate + Cents**, fonéticamente evocador de *"Rate Sense"*).
- **Propuesta de valor:** Calculadora cambiaria bidireccional y proyección referencial transparente enfocada en Venezuela (`VES`, `USD`) y el corredor LATAM/Europa (`EUR`, `COP`, `CLP`, `PEN`), con trazabilidad de fuente, fecha/hora y separación rigurosa entre cálculo matemático y lectura narrativa.
- **Personalidad y tono:** Sobrio, técnico, verificable y directo. Cero sensacionalismo financiero; cada estimación futura lleva aviso visible de carácter informativo (**no asesoría financiera**).
- **Relación con JW Solutions:** Producto independiente con identidad propia que convive en la red `Explore More jw-solutions` junto a `JW Solutions`, `Code Formatter & Auto-Doc AI` y `CodeLab Studio`.

---

## 2. Sistema de Logotipo (Isotipo y Wordmark)

### 2.1 Isotipo (`assets/brand/favicon.svg`)
- Símbolo geométrico de **moneda calibrada + vector direccional**: fondo *Deep Precision Navy* (`#0F4C81`), anillo fino de precisión y monograma `¢` estilizado con acento *Emerald Cent* (`#10B981` sobre fondo oscuro) que comunica exactitud al centavo y conversión bidireccional.
- Legible desde `16×16 px` (pestaña de navegador) hasta `180×180 px` (Apple Touch) y `1200×630 px` (OpenGraph).

### 2.2 Wordmark (`assets/brand/wordmark.svg`)
- Composición horizontal: isotipo `28×28` + tipografía geométrica limpia **`Rate`** en `#0B1324` (*Precision Ink*) y **`Cents`** en `#0F4C81` (*Deep Precision Navy*) con punto decimal/acento en `#047857` (*Emerald Cent*).
- **Área de respeto mínima:** equivalente a `0.5×` la altura del isotipo en los cuatro lados.
- **Tamaño mínimo digital:** `116 px` de ancho para el wordmark horizontal; debajo de ese ancho usar únicamente el isotipo.

### 2.3 Variantes Permitidas
1. **Principal (fondo claro `#FFFFFF` / `#F4F7FB`):** Wordmark a color oficial (`#0B1324` + `#0F4C81` + `#047857`).
2. **Invertida (fondo oscuro `#0B1324`):** Wordmark blanco (`#F8FAFC`) con acento `#34D399`.
3. **Monocroma:** `#0B1324` sobre claro o `#FFFFFF` sobre oscuro para impresión o encabezados neutros.

---

## 3. Paleta Cromática Verificada (WCAG 2.2 AA)

Todos los colores se declaran exclusivamente como variables CSS en `src/styles/main.css` (`0 style="..."` inline).

| Token CSS | HEX | Rol Semántico | Contraste Verificado | Nivel |
| :--- | :---: | :--- | :---: | :---: |
| `--rc-bg-page` | `#F4F7FB` | Lienzo principal de página | Base neutra fría | — |
| `--rc-bg-surface` | `#FFFFFF` | Superficie de paneles y tarjetas | Base de alto contraste | — |
| `--rc-ink` | `#0B1324` | Títulos, cifras, montos y texto primario sobre `#FFFFFF` | **18.5 : 1** | AAA |
| `--rc-ink-secondary` | `#334155` | Subtítulos, tasas aplicadas y texto secundario sobre `#FFFFFF` | **10.0 : 1** | AAA |
| `--rc-ink-muted` | `#475569` | Metadatos, etiquetas de fecha y caché sobre `#FFFFFF` | **7.5 : 1** | AAA |
| `--rc-primary` | `#0F4C81` | CTA principal, foco de teclado y línea histórica SVG (texto `#FFFFFF`) | **8.8 : 1** | AAA |
| `--rc-primary-hover` | `#0B3A63` | Estado hover/active de botones primarios (texto `#FFFFFF`) | **11.5 : 1** | AAA |
| `--rc-cent` | `#047857` | Acento *Emerald Cent* (estado en vivo / escenario conservador) sobre `#FFFFFF` | **5.48 : 1** | AA+ |
| `--rc-amber-ink` / `--rc-amber-bg` | `#78350F` / `#FEF3C7` | Aviso obligatorio de carácter estimativo (no asesoría financiera) | **8.7 : 1** | AAA |
| `--rc-error-ink` / `--rc-error-bg` | `#991B1B` / `#FEE2E2` | Errores de validación de fechas/montos | **7.2 : 1** | AAA |
| `--rc-footer-bg` / `--rc-footer-ink` | `#0B1324` / `#F8FAFC` | Footer `Explore More jw-solutions` | **17.7 : 1** | AAA |

---

## 4. Tipografía y Cifras (`tabular-nums`)

- **Pila tipográfica (0 KB de descarga externa, óptima para conectividad en Venezuela):**
  `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
- **Alineación numérica obligatoria:** aplicar `font-variant-numeric: tabular-nums` en `.result-box__value`, `.result-box__rate`, `.rate-card__value`, `.scenario-card__value`, `.data-table td` y `.field__control` para evitar saltos horizontales al actualizar montos y tasas.
- **Escala jerárquica:** `h1` `1.45rem` (800), resultado principal `1.95rem` (800), valores de tarjeta `1.3rem` (800), cuerpo `1rem` (`line-height: 1.55`).

---

## 5. Reglas de Uso (Do's & Don'ts)

| ✅ Hacer (Do's) | ❌ Prohibido (Don'ts) |
| :--- | :--- |
| Usar siempre el wordmark y favicon desde `assets/brand/` en SVG/PNG optimizado. | Deformar, rotar, añadir sombras pesadas o recolorear el isotipo fuera de paleta. |
| Mantener `font-variant-numeric: tabular-nums` en toda cifra financiera. | Usar `style="..."` inline o inyectar SVG/HTML con `innerHTML`. |
| Mostrar siempre el aviso de no asesoría financiera junto a cualquier proyección `X`. | Usar símbolos, sellos o nomenclatura que sugieran afiliación oficial con el BCV o bancos comerciales. |
| Mantener el footer `Explore More jw-solutions` sin `P014-SeguBot`. | Incluir referencias a `P014-SeguBot`, `tasas-de-cambio-bcv-hoy` o `comision-para-retiro-de-dolares-en-bancos`. |

---

## 6. Inventario Oficial de Activos Gráficos (Presupuesto Verificado)

| Activo | Ruta | Formato | Dimensiones | Límite | En Core `< 120 KB` |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Favicon vectorial | `assets/brand/favicon.svg` | SVG | `32×32` | `<= 2 KB` | Sí |
| Favicon clásico | `assets/brand/favicon.ico` | ICO | `32×32` | `<= 4 KB` | Sí |
| Wordmark oficial | `assets/brand/wordmark.svg` | SVG | `148×32` | `<= 4 KB` | Sí |
| Apple Touch Icon | `assets/brand/apple-touch-icon.png` | PNG | `180×180` | `<= 12 KB` | Sí |
| Sprite de monedas | `assets/icons/currencies.svg` | SVG | `24×24` (6 símbolos) | `<= 6 KB` | Sí |
| Tarjeta OpenGraph | `assets/brand/og-default.png` | PNG | `1200×630` | `<= 65 KB` | No (social/OG) |
