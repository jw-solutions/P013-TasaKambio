/**
 * Servicio de tasas de cambio y serie historica con cache TTL y consultas espaciadas.
 * Prioriza ejecucion ligera en cliente y degradacion elegante sin bloquear la UI.
 */

import { CacheManager } from './cache-manager.js';
import { addDaysIso } from './projection-engine.js';

const CACHE_KEY_RATES = 'live_rates_snapshot';

async function fetchJsonWithTimeout(url, timeoutMs, fetchFn = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calcula el diferencial porcentual entre la referencia oficial (BCV) y la referencia de mercado (P2P).
 * Formula: ((mercado - bcv) / bcv) * 100. Devuelve null si faltan referencias validas.
 */
export function computeVeSpread(veRates) {
  const bcv = Number(veRates?.bcv?.value);
  const market = Number(veRates?.p2p?.value);
  if (!Number.isFinite(bcv) || bcv <= 0 || !Number.isFinite(market) || market <= 0) {
    return null;
  }
  const spreadAbs = Number((market - bcv).toFixed(4));
  const spreadPct = Number((((market - bcv) / bcv) * 100).toFixed(2));
  const direction = spreadPct > 0 ? 'above' : spreadPct < 0 ? 'below' : 'parity';
  return {
    bcv,
    market,
    spreadAbs,
    spreadPct,
    direction,
    live: Boolean(veRates?.bcv?.live && veRates?.p2p?.live)
  };
}

export function buildFallbackSnapshot(cfg, nowIso = new Date().toISOString()) {
  const veRates = {};
  for (const ref of cfg.markets.veReferences) {
    veRates[ref.id] = {
      id: ref.id,
      label: ref.label,
      description: ref.description,
      currency: ref.currency,
      value: Number(ref.fallbackRate),
      updatedAt: nowIso,
      live: false
    };
  }
  const usdRates = {};
  const currencySources = {};
  for (const cur of cfg.markets.currencies) {
    usdRates[cur.code] = Number(cur.usdFallbackRate);
    currencySources[cur.code] = cur.code === 'USD' ? 'base' : 'fallback';
  }
  return {
    sourceState: 'fallback',
    updatedAt: nowIso,
    veRates,
    veSpread: computeVeSpread(veRates),
    usdRates,
    currencySources
  };
}

/**
 * Construye una serie historica referencial de 30 dias anclada a la tasa vigente.
 * Cuando se habilite el snapshot historico estatico (data/history-ve.json), se consume directamente.
 */
export function buildBaselineHistory(anchorRate, days = 30, endDateIso = new Date().toISOString().slice(0, 10)) {
  const safeAnchor = Number.isFinite(anchorRate) && anchorRate > 0 ? anchorRate : 54.5;
  const series = [];
  const startDate = addDaysIso(endDateIso, -(days - 1));
  const dailyStep = 0.0011;

  for (let i = 0; i < days; i++) {
    const daysFromEnd = (days - 1) - i;
    const wave = Math.sin(i * 0.45) * 0.0022;
    const factor = Math.exp(-dailyStep * daysFromEnd + wave);
    const rate = i === days - 1 ? safeAnchor : Number((safeAnchor * factor).toFixed(4));
    series.push({
      date: addDaysIso(startDate, i),
      rate
    });
  }
  return series;
}

export class RatesService {
  constructor(cfg, { cacheManager = null, fetchFn = null } = {}) {
    this.cfg = cfg;
    this.cache = cacheManager || new CacheManager({ prefix: cfg.cache.storagePrefix });
    this.fetchFn = fetchFn || (typeof globalThis !== 'undefined' ? globalThis.fetch : null);
  }

  async getSnapshot({ forceRefresh = false } = {}) {
    const { ratesTtlMs, staleWhileRevalidateMs, minRefreshIntervalMs, requestTimeoutMs } = this.cfg.cache;
    const cached = this.cache.read(CACHE_KEY_RATES, {
      ttlMs: ratesTtlMs,
      staleWhileRevalidateMs
    });

    if (cached.hit && cached.fresh && !forceRefresh) {
      return { ...cached.value, cacheStatus: 'fresh-cache' };
    }

    if (forceRefresh && !this.cache.canRefresh(CACHE_KEY_RATES, minRefreshIntervalMs) && cached.hit) {
      return { ...cached.value, cacheStatus: 'throttled-cache' };
    }

    try {
      const liveSnapshot = await this._fetchLive(requestTimeoutMs);
      this.cache.write(CACHE_KEY_RATES, liveSnapshot);
      return { ...liveSnapshot, cacheStatus: 'live-network' };
    } catch {
      if (cached.hit && cached.stale) {
        return { ...cached.value, cacheStatus: 'stale-cache' };
      }
      const fallback = buildFallbackSnapshot(this.cfg);
      return { ...fallback, cacheStatus: 'fallback-local' };
    }
  }

  async _fetchLive(timeoutMs) {
    const nowIso = new Date().toISOString();
    const base = buildFallbackSnapshot(this.cfg, nowIso);
    const veSource = this.cfg.dataSources.venezuelaPrimary;
    const globalSource = this.cfg.dataSources.globalReference;

    const requests = [];
    if (veSource?.enabled) {
      const baseUrl = veSource.baseUrl.replace(/\/$/, '');
      requests.push(
        fetchJsonWithTimeout(`${baseUrl}${veSource.endpoints.usd}`, timeoutMs, this.fetchFn).catch(() => null),
        fetchJsonWithTimeout(`${baseUrl}${veSource.endpoints.eur}`, timeoutMs, this.fetchFn).catch(() => null)
      );
    } else {
      requests.push(Promise.resolve(null), Promise.resolve(null));
    }

    if (globalSource?.enabled) {
      requests.push(fetchJsonWithTimeout(globalSource.baseUrl, timeoutMs, this.fetchFn).catch(() => null));
    } else {
      requests.push(Promise.resolve(null));
    }

    const [usdList, eurList, globalData] = await Promise.all(requests);
    let veHits = 0;

    const applyVe = (id, list, field) => {
      if (!Array.isArray(list)) return;
      const item = list.find((x) => x && x.fuente === field);
      const val = item ? Number(item.promedio) : NaN;
      if (Number.isFinite(val) && val > 0 && base.veRates[id]) {
        base.veRates[id].value = val;
        base.veRates[id].updatedAt = item.fechaActualizacion || nowIso;
        base.veRates[id].live = true;
        veHits++;
      }
    };

    applyVe('bcv', usdList, 'oficial');
    applyVe('eur_bcv', eurList, 'oficial');
    applyVe('p2p', usdList, 'paralelo');

    if (base.veRates.bcv.live && base.veRates.p2p.live) {
      base.veRates.avg.value = Number(((base.veRates.bcv.value + base.veRates.p2p.value) / 2).toFixed(4));
      base.veRates.avg.live = true;
      base.veRates.avg.updatedAt = base.veRates.bcv.updatedAt;
    }

    if (base.veRates.bcv.live) {
      base.currencySources.VES = 'live';
    }

    if (globalData && globalData.rates && typeof globalData.rates === 'object') {
      for (const cur of this.cfg.markets.currencies) {
        if (cur.code === 'VES' || cur.code === 'USD') continue;
        const rateVal = Number(globalData.rates[cur.code]);
        if (Number.isFinite(rateVal) && rateVal > 0) {
          base.usdRates[cur.code] = rateVal;
          base.currencySources[cur.code] = 'live';
        }
      }
    }

    if (veHits === 0) {
      throw new Error('Sin respuesta valida de fuentes primarias.');
    }

    base.sourceState = 'live';
    base.updatedAt = base.veRates.bcv.updatedAt || nowIso;
    base.veSpread = computeVeSpread(base.veRates);
    return base;
  }
}
