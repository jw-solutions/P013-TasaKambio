# TRAE.md — P013-TasaKambio (Espejo de CLAUDE.md)

**Proyecto:** `P013-TasaKambio`  
**Propósito:** Calculadora cambiaria bidireccional enfocada en Venezuela (`VES`, `USD`, `EUR`, `COP`, `CLP`, `PEN`), historial y proyección referencial a fecha futura `X`, y artículos estáticos del ecosistema `jw-solutions`, independiente de `P001-jw-solutions-website`.

## Reglas Técnicas Innegociables del Proyecto
1. **Marca y Compuerta Fase 0A (CERRADA):** Marca comercial aprobada **RateCents** en `https://ratecents.jw-solutions.com` (`brandGateStatus: "APPROVED_SUBDOMAIN"`, ID interno `P013-TasaKambio`). **Fase 2 habilitada.** Mantener desactivados los enlaces hacia `P013` en `P001`/`P011`/`P012` hasta verificar el despliegue en vivo y recibir orden explícita de **[J]**.
2. **Aislamiento:**
   - Prohibido modificar `P001-jw-solutions-website` o `P014-SeguBot` desde tareas de `P013`.
   - `P014-SeguBot` permanece excluido de `Explore More jw-solutions` y de `content/posts-config.json` hasta que esté comercializable.
3. **Exclusiones explícitas:** Prohibido crear o indexar secciones equivalentes a `tasas-de-cambio-bcv-hoy` o `comision-para-retiro-de-dolares-en-bancos`.
4. **Protección VPS (`107.172.159.114`):** `MemoryHigh=512M` / `MemoryMax=768M`. Arquitectura 100% estática + ejecución ligera en cliente + caché con TTL. Cero procesos backend residentes pesados.
5. **Seguridad y Accesibilidad:** `0 innerHTML` inseguro, `0 style="..."` inline, CSP estricta sin `'unsafe-inline'`, sin secretos ni PII, WCAG 2.2 AA.

## Comandos de Verificación
- Pruebas Node: `node --test tests/engines.test.mjs`
- Pruebas Python de cumplimiento: `python -m unittest discover -s tests -p "test_*.py"` (o `pytest` si está disponible en el entorno)
- Verificación del manifiesto de artículos: `node scripts/posts-manifest.js verify`

## Tríada Documental
- `docs/PlanDeTrabajo.md`
- `docs/pendientes.md`
- `docs/MapaDelProyecto.md`
