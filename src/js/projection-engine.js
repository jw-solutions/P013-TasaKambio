/**
 * Motor matematico determinista de Historial y Proyeccion a Fecha Futura X.
 * Disenado para ejecucion ligera O(n) en cliente (0 MB RAM adicional en VPS).
 *
 * Separacion estricta: este modulo SOLO calcula estadisticas y escenarios numericos.
 * La explicacion narrativa y el aviso legal viven en projection-narrative.js.
 */

const MS_PER_DAY = 86_400_000;

function toUtcMidnightMs(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    throw new Error(`Fecha ISO invalida (esperado YYYY-MM-DD): ${isoDate}`);
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || (check.getUTCMonth() + 1) !== m || check.getUTCDate() !== d) {
    throw new Error(`Fecha calendario inexistente: ${isoDate}`);
  }
  return ms;
}

const TRADING_DAYS_PER_YEAR = 252;

/**
 * Clasifica la volatilidad diaria observada en un nivel discreto sin texto narrativo.
 * Umbrales diarios: low (< 0.4%), moderate (0.4% a < 1.2%), high (>= 1.2%).
 */
export function classifyVolatility(dailyVolatility) {
  const safeVol = Number.isFinite(dailyVolatility) && dailyVolatility >= 0 ? dailyVolatility : 0;
  let level = 'low';
  if (safeVol >= 0.012) level = 'high';
  else if (safeVol >= 0.004) level = 'moderate';
  return {
    level,
    dailyPct: Number((safeVol * 100).toFixed(3)),
    annualizedPct: Number((safeVol * Math.sqrt(TRADING_DAYS_PER_YEAR) * 100).toFixed(2))
  };
}

export function addDaysIso(isoDate, days) {
  const baseMs = toUtcMidnightMs(isoDate);
  const next = new Date(baseMs + days * MS_PER_DAY);
  return next.toISOString().slice(0, 10);
}

/**
 * Calcula estadisticas historicas basicas (retornos logaritmicos diarios, deriva y volatilidad).
 */
export function analyzeHistory(series) {
  if (!Array.isArray(series) || series.length < 3) {
    throw new Error('La serie historica requiere al menos 3 observaciones validas.');
  }

  const ordered = [...series]
    .map((p) => ({ date: String(p.date), rate: Number(p.rate) }))
    .filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(p.rate) && p.rate > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (ordered.length < 3) {
    throw new Error('No hay suficientes observaciones validas en la serie historica.');
  }

  const logReturns = [];
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    const curr = ordered[i];
    const deltaDays = Math.max(1, Math.round((toUtcMidnightMs(curr.date) - toUtcMidnightMs(prev.date)) / MS_PER_DAY));
    const dailyLogReturn = Math.log(curr.rate / prev.rate) / deltaDays;
    logReturns.push(dailyLogReturn);
  }

  const n = logReturns.length;
  const meanDailyLogReturn = logReturns.reduce((acc, v) => acc + v, 0) / n;
  const variance = n > 1
    ? logReturns.reduce((acc, v) => acc + ((v - meanDailyLogReturn) ** 2), 0) / (n - 1)
    : 0;
  const dailyVolatility = Math.sqrt(Math.max(0, variance));

  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  const totalChangePct = ((last.rate - first.rate) / first.rate) * 100;
  const minRate = ordered.reduce((m, p) => Math.min(m, p.rate), Infinity);
  const maxRate = ordered.reduce((m, p) => Math.max(m, p.rate), -Infinity);

  let trendDirection = 'stable';
  if (meanDailyLogReturn > 0.0003) trendDirection = 'upward';
  else if (meanDailyLogReturn < -0.0003) trendDirection = 'downward';

  const volMeta = classifyVolatility(dailyVolatility);

  return {
    ordered,
    observations: ordered.length,
    firstDate: first.date,
    lastDate: last.date,
    lastRate: last.rate,
    minRate,
    maxRate,
    totalChangePct,
    meanDailyLogReturn,
    dailyVolatility,
    volatilityLevel: volMeta.level,
    annualizedVolatilityPct: volMeta.annualizedPct,
    trendDirection
  };
}

/**
 * Proyecta 3 escenarios referenciales (Conservador, Base, Optimista/Estres) para una fecha futura X.
 */
export function projectToTargetDate({
  series,
  targetDate,
  minHorizonDays = 1,
  maxHorizonDays = 180,
  dampingFactor = 0.85,
  volatilityMultiplier = 1.0
}) {
  const stats = analyzeHistory(series);
  const lastMs = toUtcMidnightMs(stats.lastDate);
  const targetMs = toUtcMidnightMs(targetDate);
  const horizonDays = Math.round((targetMs - lastMs) / MS_PER_DAY);

  if (horizonDays < minHorizonDays || horizonDays > maxHorizonDays) {
    throw new Error(`El horizonte debe estar entre ${minHorizonDays} y ${maxHorizonDays} dias (recibido: ${horizonDays}).`);
  }

  const dampedDrift = stats.meanDailyLogReturn * dampingFactor;
  const effectiveVol = Math.max(stats.dailyVolatility, 0.0015) * volatilityMultiplier;
  const bandSpread = 0.85 * effectiveVol * Math.sqrt(horizonDays);

  const computeAt = (days) => {
    const spread = 0.85 * effectiveVol * Math.sqrt(days);
    const base = stats.lastRate * Math.exp(dampedDrift * days);
    const conservative = stats.lastRate * Math.exp((dampedDrift * days) - spread);
    const optimistic = stats.lastRate * Math.exp((dampedDrift * days) + spread);
    return {
      dayOffset: days,
      date: addDaysIso(stats.lastDate, days),
      conservative: Number(conservative.toFixed(4)),
      base: Number(base.toFixed(4)),
      optimistic: Number(optimistic.toFixed(4))
    };
  };

  const checkpoints = [];
  const step = Math.max(1, Math.floor(horizonDays / 6));
  for (let d = step; d < horizonDays; d += step) {
    checkpoints.push(computeAt(d));
  }
  const finalPoint = computeAt(horizonDays);
  checkpoints.push(finalPoint);

  const baseChangePct = ((finalPoint.base - stats.lastRate) / stats.lastRate) * 100;

  return {
    modelId: 'damped-log-drift-v1',
    baseDate: stats.lastDate,
    targetDate,
    horizonDays,
    lastRate: stats.lastRate,
    trendDirection: stats.trendDirection,
    historicalWindowDays: stats.observations,
    historicalChangePct: Number(stats.totalChangePct.toFixed(2)),
    volatilityLevel: stats.volatilityLevel,
    dailyVolatilityPct: Number((stats.dailyVolatility * 100).toFixed(3)),
    annualizedVolatilityPct: stats.annualizedVolatilityPct,
    bandSpreadLog: Number(bandSpread.toFixed(4)),
    scenarios: {
      conservative: finalPoint.conservative,
      base: finalPoint.base,
      optimistic: finalPoint.optimistic
    },
    baseChangePct: Number(baseChangePct.toFixed(2)),
    checkpoints
  };
}
