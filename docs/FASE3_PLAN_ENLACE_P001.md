# Propuesta Coordinada de Enlace — `P001-jw-solutions-website` → **RateCents** (`https://ratecents.jw-solutions.com`)

**Proyecto Destino:** `P013-TasaKambio` (**RateCents** — `https://ratecents.jw-solutions.com`)  
**Proyecto Origen (Solo Planificado — NO MODIFICADO):** `P001-jw-solutions-website` (`https://jw-solutions.com/`)  
**Estado:** 🧊 **PROPUESTA DOCUMENTADA / PENDIENTE AUTORIZACIÓN EXPRESA DE [J]**  
**Regla de aislamiento:** Ningún archivo de `P001-jw-solutions-website`, `P011`, `P012` ni `P014-SeguBot` ha sido tocado en este turno.

---

## 1. Prerrequisitos Obligatorios Antes de Activar el Enlace

1. **Despliegue estático verificado en producción:** `https://ratecents.jw-solutions.com` respondiendo `HTTP 200` sobre HTTPS/TLS válido (Cloudflare DNS + Nginx/Caddy estático en VPS `107.172.159.114`, **0 procesos residentes adicionales**).
2. **Validación de cabeceras y accesibilidad en vivo:** CSP sin `'unsafe-inline'`, `X-Content-Type-Options: nosniff`, `canonical` resolviendo a `https://ratecents.jw-solutions.com`, sin marcadores `{{...}}` y Lighthouse Accessibility >= 95.
3. **Respaldo previo obligatorio (`.bak`):** antes de editar `P001-jw-solutions-website/index.html`, generar respaldo en `D:\IA_Model\TRAE\Proyectos\P001-jw-solutions-website\_respaldos_locales\`.
4. **Orden explícita de [J]:** autorización expresa para intervenir `P001` y encender los flags en `P013/site.config.json`.

---

## 2. Cambios Propuestos en `P001-jw-solutions-website` (Cuando [J] Autorice)

*(Auditado previamente en solo lectura sobre `P001/index.html`; se propone modificación quirúrgica mínima sin alterar la calculadora actual ni tocar `P014-SeguBot`.)*

### 2.1 Tarjeta de Herramienta Independiente en Sección `#tools` (`P001/index.html`)
- Añadir o actualizar tarjeta dedicada para **RateCents** junto a `Code Formatter & Auto-Doc AI`:
  - **Título:** `RateCents · Calculadora Cambiaria`
  - **Descripción ES:** `Calculadora bidireccional multi-país (VES, USD, EUR, COP, CLP, PEN) con historial y proyección referencial.`
  - **Descripción EN:** `Bidirectional multi-currency calculator (VES, USD, EUR, COP, CLP, PEN) with history and reference projection.`
  - **Enlace externo seguro:** `href="https://ratecents.jw-solutions.com/" target="_blank" rel="noopener noreferrer"`
  - **Cumplimiento:** `0 style="..."` inline, sin `innerHTML`, respetando las clases `.tool-card` / `.tool-link` existentes de `P001`.

### 2.2 Enlace Complementario en el Modal de Calculadora Rápida (`#modal-tool-fx` en `P001/index.html`)
- Conservar intacto el monitor rápido actual de `P001` (sin borrar código base) y añadir un botón secundario en `.fx-actions`:
  - **ES:** `Abrir calculadora completa en RateCents`
  - **EN:** `Open full calculator on RateCents`
  - **Destino:** `https://ratecents.jw-solutions.com/` (`target="_blank" rel="noopener noreferrer"`).

### 2.3 Activación Sincronizada en `P013-TasaKambio/site.config.json`
- Solo tras verificar el despliegue en vivo y aplicar los cambios en `P001`:
  - Cambiar `ecosystemLinks.p013SelfActive` a `true` y `ecosystemLinks.outboundToP013Enabled` a `true`.
  - Actualizar el ítem `P013-TasaKambio` en `networkItems`: `name: "RateCents"`, `url: "https://ratecents.jw-solutions.com/"`, `status: "active"`, `showInFooter: true`.
  - **Mantener `P014-SeguBot` estrictamente excluido** (`excludedProjects: ["P014-SeguBot"]`).

---

## 3. Verificación Post-Enlace (Cuando se Ejecute en Turno Futuro)
1. Comprobar que `P001` mantiene `0` errores de consola, CSP válida y `0` referencias a `P014-SeguBot`.
2. Comprobar enlace bidireccional limpio: `jw-solutions.com` → `ratecents.jw-solutions.com` y pie `Explore More jw-solutions` de `RateCents` → `jw-solutions.com`.
3. Ejecutar suites de pruebas de `P013` (`node --test` + `unittest`) y verificación de `P001`.
