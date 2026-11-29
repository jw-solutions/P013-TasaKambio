/**
 * Capa de explicacion narrativa desacoplada del motor matematico de proyeccion.
 * Permite generar lectura determinista local y estructurar payloads JSON limpios
 * para enriquecimiento opcional con IA externa, siempre acompanada del aviso legal.
 */

export const DEFAULT_PROJECTION_DISCLAIMER =
  'Aviso informativo: las proyecciones y escenarios a fecha futura son estimaciones estadisticas basadas en datos historicos de referencia. No constituyen asesoria financiera, recomendacion de inversion ni garantia de tasa futura.';

const TREND_LABELS = Object.freeze({
  upward: 'alcista moderada',
  downward: 'bajista moderada',
  stable: 'lateral / estable'
});

/**
 * Construye una explicacion narrativa determinista y auditable a partir de la salida del motor.
 */
export function buildDeterministicNarrative(projection, {
  pairLabel = 'USD / VES',
  disclaimer = DEFAULT_PROJECTION_DISCLAIMER
} = {}) {
  if (!projection || !projection.scenarios) {
    throw new Error('Se requiere una salida valida de projectToTargetDate().');
  }

  const trendText = TREND_LABELS[projection.trendDirection] || 'mixta';
  const sign = projection.baseChangePct >= 0 ? '+' : '';

  return {
    headline: `Escenario referencial ${pairLabel} hacia ${projection.targetDate} (${projection.horizonDays} dias)`,
    summary: `Sobre una ventana de ${projection.historicalWindowDays} observaciones con tendencia ${trendText} (volatilidad diaria historica de ${projection.dailyVolatilityPct}%), el escenario base estima ${projection.scenarios.base.toFixed(2)} (${sign}${projection.baseChangePct}% respecto a ${projection.lastRate.toFixed(2)}).`,
    bandExplanation: `El rango estadistico de referencia se ubica entre ${projection.scenarios.conservative.toFixed(2)} (escenario conservador) y ${projection.scenarios.optimistic.toFixed(2)} (escenario superior). Cuanto mayor es el horizonte X, mayor es la amplitud de incertidumbre.`,
    methodologyNote: `Modelo ${projection.modelId}: deriva logaritmica amortiguada + dispersion por volatilidad historica escalada por raiz del horizonte.`,
    disclaimer,
    isFinancialAdvice: false
  };
}

/**
 * Contrato JSON minimalista inter-IA para enriquecimiento narrativo externo opcional (batch/estatico).
 * Nunca expone PII ni secretos.
 */
export function buildAiNarrativePayload(projection, pairLabel = 'USD / VES') {
  return {
    task: 'explain_fx_projection',
    input: {
      pair: pairLabel,
      model_id: projection.modelId,
      base_date: projection.baseDate,
      target_date: projection.targetDate,
      horizon_days: projection.horizonDays,
      last_rate: projection.lastRate,
      trend: projection.trendDirection,
      daily_volatility_pct: projection.dailyVolatilityPct,
      scenarios: projection.scenarios
    },
    output_format: 'json',
    fields: ['headline', 'summary', 'risk_factors', 'disclaimer'],
    lang: 'es'
  };
}
