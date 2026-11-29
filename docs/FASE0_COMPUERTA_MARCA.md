# Fase 0A — Dictamen de Compuerta de Disponibilidad Comercial (`RateCents` / `ratecents.jw-solutions.com`)

**Proyecto (ID interno):** `P013-TasaKambio`  
**Marca comercial aprobada:** **RateCents**  
**Host objetivo aprobado:** `https://ratecents.jw-solutions.com`  
**Fecha de cierre de Compuerta:** 2026-11-29  
**Estado de Compuerta:** ✅ **CERRADA PARA SUBDOMINIO (`APPROVED_SUBDOMAIN`)**  
**Desbloqueo:** **Fase 2 (Manual de Marca y activos gráficos definitivos) queda HABILITADA.** Los enlaces salientes en `P001`, `P011` y `P012` permanecen desactivados hasta verificar el despliegue en vivo de `ratecents.jw-solutions.com` y recibir autorización expresa de **[J]**.

---

## 0. Dictamen de Cierre — Validación de **RateCents** (`ratecents.jw-solutions.com`)

| Criterio | Resultado Observado | Nivel de Riesgo | Evidencia / Nota Técnica |
| :--- | :--- | :---: | :--- |
| **Presencia fintech/remesas activa (`RateCents`)** | Sin app ni plataforma comercial de cambio de divisas o remesas operando bajo `RateCents` o `ratecents.com`. | 🟢 | En web aparece principalmente `rateCents` como nombre de campo JSON/API en software (refuerza noción de precisión al centavo), no como marca competidora de cambio. |
| **Colisión fonética en corredor VE + LATAM/EU** | **NULA.** Elimina por completo la colisión roja que tenía `TasaKambio` frente a `Kambio` (VE) y `TKambio` (PE, SBS). | 🟢 | Juego fonético natural *Rate + Cents* (*"Rate Sense"*), claro y memorable en inglés y español. |
| **Conflicto interno de subdominio (`ratecents.jw-solutions.com`)** | **CERO conflictos.** Verificado en solo lectura en `P001-jw-solutions-website` (0 ocurrencias). | 🟢 | Opera bajo el dominio ya controlado por **[J]** (`jw-solutions.com` / Cloudflare DNS), sin bloqueos por IP Venezuela y con costo de dominio \$0. |
| **Portabilidad futura a dominio propio** | **100% desacoplado.** Migrar en el futuro a `ratecents.com` o `ratecents.app` exige editar únicamente `brand.domain` y `brand.canonicalBaseUrl` en `site.config.json` y recompilar `posts/`. | 🟢 | Validado por prueba E2E automatizada en `tests/engines.test.mjs`. |

---

## 1. Histórico de Evaluación del Nombre Inicial: "TasaKambio" (Descartado como Marca Pública)

| Criterio | Resultado Observado | Nivel de Riesgo | Evidencia / Nota Técnica |
| :--- | :--- | :---: | :--- |
| **Presencia web indexada exacta (`TasaKambio`)** | Sin plataforma pública activa indexada bajo la cadena exacta `TasaKambio`. | 🟢 | Búsqueda abierta sin resultados activos para `tasakambio.com`, `tasakambio.app` ni `tasakambio.ve`. |
| **Colisión fonética en Venezuela (`Kambio`)** | **ALTA.** Existe una app móvil muy posicionada en Venezuela llamada **"Kambio: Dólar BCV y USDT"** (calculadora BCV/USDT, gráficos históricos y tarjetas compartibles). | 🔴 | Riesgo directo de confusión de usuario, pérdida de tráfico orgánico ("error de escritura") y conflicto comercial en el mismo nicho exacto. |
| **Colisión fonética en LATAM (`TKambio`)** | **ALTA.** **`TKambio`** (`tkambio.com` / `tkambio.us`) es una casa de cambio digital legalmente constituida en Perú e inscrita ante la SBS, justo uno de los mercados iniciales del MVP (`PEN / Perú`). | 🔴 | Solapamiento fonético casi idéntico (*TasaKambio* vs *TKambio*) en Clase 36 (servicios financieros/divisas) y mercado `PEN`. |
| **Colisión con referencia funcional (`tcambio.app`)** | **MEDIA-ALTA.** `tcambio.app` opera en el mismo vertical de conversión y noticias de tasas. | 🟡 | Diferenciación débil si se usa `.app` o grafía demasiado cercana. |
| **Registrabilidad marcaria descriptiva (`TasaCambio`)** | Término descriptivo/genérico en oficinas de PI (SAPI, SIC, Indecopi, OEPM); el cambio de `C` por `K` no elimina similitud fonética en exámenes de registrabilidad. | 🟡 | El criterio de confundibilidad marcaria evalúa similitud fonética antes que ortográfica. |
| **Verificación registral DNS / WHOIS / RDAP en vivo** | **Pendiente ejecución externa** (el sandbox local no consulta registradores en tiempo real). | 🟡 | Confirmar disponibilidad real en **Cloudflare Registrar** (`.com` / `.app`, compatible con IP Venezuela) y **NIC.ve** (`.ve` / `.com.ve`). |

---

## 2. Dictamen Ejecutivo

- **Viabilidad técnica de dominio:** Probable disponibilidad de `tasakambio.com` / `tasakambio.app` / `tasakambio.ve` (sujeta a validación directa en registrador).
- **Viabilidad comercial y marcaria:** **⚠️ RIESGO ALTO POR COLISIÓN FONÉTICA** en dos mercados clave del propio MVP:
  1. **Venezuela:** `Kambio` (app líder de dólar BCV/USDT).
  2. **Perú (`PEN`):** `TKambio` (fintech regulada por la SBS).
- **Recomendación de ingeniería y marca:** Mantener `TasaKambio` únicamente como **nombre clave de trabajo (`workingName`)** desacoplado en `site.config.json`, y evaluar **una alternativa distintiva libre de colisión fonética** antes de comprar dominio o iniciar Fase 2.

---

## 3. Matriz Comparativa de Alternativas (Decisión Fase 0A)

| Candidato | Claridad Fonética (ES/LATAM) | Memorabilidad | Encaje Venezuela + LATAM/EU | Riesgo Colisión (`Kambio` / `TKambio`) | Verificación Pendiente (Dominio / Marca) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **TasaPulso** *(Recomendado #1)* | Alta (sin ambigüedad `C`/`K`) | Alta (evoca tasa + pulso/proyección) | Muy alto (`VES` + `EUR/COP/CLP/PEN`) | 🟢 Bajo | Validar `.com` / `.app` en Cloudflare Registrar + búsqueda fonética SAPI Clase 36. |
| **VexTasa** *(Recomendado #2)* | Alta (7 letras, corte fintech) | Alta (distintivo y registrable) | Alto (ancla `VE` + `FX`/`Tasa`) | 🟢 Bajo | Validar `.com` / `.app` en Cloudflare Registrar + SAPI / Indecopi. |
| **PulsoVES** | Alta | Media-Alta (muy local VE) | Medio (más atado a `VES` si escala) | 🟢 Bajo | Validar `.com` / `.ve` en Cloudflare Registrar + NIC.ve + SAPI. |
| **TasaRuta** | Alta | Media-Alta (evoca corredores/trayectoria) | Alto (remesas/conversión multi-país) | 🟢 Bajo | Validar `.com` / `.app` en Cloudflare Registrar + SAPI. |
| **TasaKambio** *(Línea base actual)* | Media (requiere deletrear `K`) | Media (se confunde con `Kambio`/`TKambio`) | Medio | 🔴 Alto | Alto riesgo fonético en VE (`Kambio`) y PE (`TKambio` SBS) + validar `.com`/`.app`/`.ve`. |

---

## 4. Acciones Requeridas para Cerrar Fase 0A

1. **[J]** decide si conserva `TasaKambio` o adopta una alternativa distintiva (p. ej., `TasaPulso` o `VexTasa`).
2. Verificar disponibilidad real y comprar dominio en registrador compatible con IP Venezuela (**Cloudflare Registrar** recomendado).
3. Realizar búsqueda fonética rápida en **SAPI (Venezuela)** y mercados objetivo antes de aprobar Fase 2.
4. Una vez cerrado: actualizar únicamente `site.config.json` (`brand.workingName`, `brand.domain`, `brand.canonicalBaseUrl`, `brand.brandGateStatus = "APPROVED"`), sin reescribir el código base.

---

## 5. Comprobaciones Reales Pendientes de Ejecutar / Validar por [J]

| # | Comprobación | Alcance / Extensiones | Canal Oficial Recomendado (IP Venezuela OK) | Estado |
| :-: | :--- | :--- | :--- | :---: |
| 1 | **Disponibilidad real de dominio `.com`** | Candidato elegido (ej. `tasapulso.com`, `vextasa.com`, `tasakambio.com`) | Cloudflare Registrar / RDAP `rdap.verisign.com` | ⏳ Pendiente [J] |
| 2 | **Disponibilidad real de dominio `.app`** | Candidato elegido (`*.app` exige HTTPS/HSTS nativo) | Cloudflare Registrar / Google Registry RDAP | ⏳ Pendiente [J] |
| 3 | **Disponibilidad territorial `.ve` / `.com.ve`** | Candidato elegido (opcional para anclaje local VE) | NIC.ve (CONATEL) | ⏳ Pendiente [J] |
| 4 | **Búsqueda fonética y de marca en Venezuela** | Clase 36 (servicios financieros/información de tasas) y Clase 42 (software/SaaS) | SAPI (Servicio Autónomo de la Propiedad Intelectual) | ⏳ Pendiente [J] |
| 5 | **Búsqueda fonética en mercados iniciales MVP** | Evitar oposición en `PE` (`TKambio` SBS), `CO`, `CL`, `ES` | Indecopi (PE) · SIC (CO) · INAPI (CL) · OEPM (ES) | ⏳ Pendiente [J] |
| 6 | **Verificación de handles sociales y correo** | Consistencia de dominio para `noreply@<dominio>` (Resend / Cloudflare Email Routing) | Comprobación directa tras elegir candidato ganador | ⏳ Pendiente [J] |
