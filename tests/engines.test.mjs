import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  validateSiteConfig,
  getActiveCurrencies,
  getSafeNetworkItems,
  resolveCanonicalBaseUrl,
  resolvePostsOutputDir
} from '../src/config/site-config.js';
import { CacheManager } from '../src/js/cache-manager.js';
import { RatesService, computeVeSpread } from '../src/js/rates-service.js';
import { parseAmount, buildUsdBaseTable, convertCurrency, formatMoney } from '../src/js/calculator-engine.js';
import { cleanInput, MAX_INPUT_BYTES_UTF8, utf8ByteLength } from '../src/js/dom-safe.js';
import { resolveLang, normalizeLang, BASE_ES, SUPPORTED_LANGS, t } from '../src/js/i18n.js';
import {
  fetchSessionEntitlement,
  startTrial7d,
  createPassCheckout,
  hasCsrfTokenInMemory,
  resetCsrfTokenInMemory
} from '../src/js/api-client.js';
import { analyzeHistory, projectToTargetDate, addDaysIso, classifyVolatility } from '../src/js/projection-engine.js';
import { buildDeterministicNarrative, buildAiNarrativePayload } from '../src/js/projection-narrative.js';

const siteConfig = JSON.parse(fs.readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));

test('site.config.json pasa validacion integral, flags activos y 7 idiomas', () => {
  const errors = validateSiteConfig(siteConfig);
  assert.deepEqual(errors, []);
  assert.equal(siteConfig.ecosystemLinks.p013SelfActive, true);
  assert.equal(siteConfig.ecosystemLinks.outboundToP013Enabled, true);
  assert.deepEqual(siteConfig.brand.supportedLocales, ['es', 'en', 'pt-BR', 'pt-PT', 'fr', 'de', 'it']);

  const codes = getActiveCurrencies(siteConfig).map((c) => c.code);
  assert.deepEqual(codes, ['VES', 'USD', 'EUR', 'COP', 'CLP', 'PEN']);

  const network = getSafeNetworkItems(siteConfig);
  assert.equal(network.length, 4);
  assert.equal(network[3].id, 'ratecents');
  assert.equal(network[3].name, 'RateCents');
});

test('calculator-engine maneja montos cero, negativos, grandes y conversiones bidireccionales de las 6 monedas', () => {
  assert.equal(parseAmount('0'), 0);
  assert.equal(parseAmount('0,00'), 0);
  assert.equal(parseAmount('-50'), null);
  assert.equal(parseAmount('-0,50'), null);
  assert.equal(parseAmount('1.250,50'), 1250.5);
  assert.equal(parseAmount('100.000'), 100000);
  assert.equal(parseAmount('1000000000'), 1_000_000_000);
  assert.equal(parseAmount('99999999999999999'), null);
  assert.equal(parseAmount('42.75'), 42.75);
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('1'.repeat(MAX_INPUT_BYTES_UTF8 + 1)), null);
  assert.equal(cleanInput('a'.repeat(MAX_INPUT_BYTES_UTF8 + 100), { rejectOverflow: true }), null);
  assert.equal(utf8ByteLength(cleanInput('€'.repeat(6000))) <= MAX_INPUT_BYTES_UTF8, true);

  const currencies = getActiveCurrencies(siteConfig);
  const table = buildUsdBaseTable(
    currencies,
    { EUR: 0.92, COP: 4200, CLP: 950, PEN: 3.75 },
    { bcv: { value: 55 }, p2p: { value: 65 }, avg: { value: 60 } },
    'bcv'
  );

  const zeroConv = convertCurrency({ amount: 0, from: 'USD', to: 'VES', usdBaseTable: table });
  assert.equal(zeroConv.converted, 0);

  assert.throws(() => convertCurrency({ amount: -10, from: 'USD', to: 'VES', usdBaseTable: table }));
  assert.throws(() => convertCurrency({ amount: 10, from: 'XXX', to: 'VES', usdBaseTable: table }));

  const pairs = [
    ['USD', 'VES'],
    ['EUR', 'VES'],
    ['COP', 'VES'],
    ['CLP', 'VES'],
    ['PEN', 'VES'],
    ['COP', 'PEN']
  ];
  for (const [from, to] of pairs) {
    const forward = convertCurrency({ amount: 250, from, to, usdBaseTable: table });
    const backward = convertCurrency({ amount: forward.converted, from: to, to: from, usdBaseTable: table });
    assert.ok(Math.abs(backward.converted - 250) < 1e-6, `Ida y vuelta fallo para ${from}<->${to}`);
  }

  // Formato es-VE: separador de miles y coma decimal, mas fallback seguro ante NaN
  const formattedVe = formatMoney(1250.5, 2, 'es-VE');
  assert.match(formattedVe, /1\.?250,50/);
  assert.equal(formatMoney(Number.NaN, 2, 'es-VE'), '—');
});

test('cache-manager y rates-service degradan limpiamente ante TTL expirado, throttled-cache y fallos de red', async () => {
  let clock = 1_000_000;
  let fetchCalls = 0;
  const cache = new CacheManager({ prefix: 'test_net', nowFn: () => clock });

  // 1) Primera lectura con red exitosa -> live-network
  const okFetch = async (url) => {
    fetchCalls++;
    return {
      ok: true,
      json: async () => {
        if (url.endsWith('/dolares')) {
          return [
            { fuente: 'oficial', promedio: 56.2, fechaActualizacion: '2026-11-29T12:00:00Z' },
            { fuente: 'paralelo', promedio: 64.8, fechaActualizacion: '2026-11-29T12:00:00Z' }
          ];
        }
        if (url.endsWith('/euros')) {
          return [{ fuente: 'oficial', promedio: 60.5, fechaActualizacion: '2026-11-29T12:00:00Z' }];
        }
        return { rates: { EUR: 0.93, COP: 4210, CLP: 960, PEN: 3.76 } };
      }
    };
  };

  const serviceOk = new RatesService(siteConfig, { cacheManager: cache, fetchFn: okFetch });
  const snap1 = await serviceOk.getSnapshot();
  assert.equal(snap1.cacheStatus, 'live-network');
  assert.equal(snap1.sourceState, 'live');
  assert.equal(snap1.veRates.bcv.value, 56.2);
  assert.equal(snap1.currencySources.COP, 'live');
  assert.ok(snap1.veSpread);
  assert.equal(snap1.veSpread.spreadPct, 15.3);
  assert.equal(snap1.veSpread.direction, 'above');
  assert.equal(snap1.veSpread.live, true);
  const callsAfterFirst = fetchCalls;

  // 2) Dentro del TTL -> fresh-cache (sin llamar a red)
  clock += 30_000;
  const snap2 = await serviceOk.getSnapshot();
  assert.equal(snap2.cacheStatus, 'fresh-cache');
  assert.equal(fetchCalls, callsAfterFirst);

  // 3) forceRefresh dentro de minRefreshIntervalMs -> throttled-cache (0 llamadas extra a red)
  clock += 30_000;
  const snapThrottled = await serviceOk.getSnapshot({ forceRefresh: true });
  assert.equal(snapThrottled.cacheStatus, 'throttled-cache');
  assert.equal(fetchCalls, callsAfterFirst);

  // 3) TTL expirado pero dentro de staleWhileRevalidate + red caida -> stale-cache
  clock += siteConfig.cache.ratesTtlMs + 5_000;
  const failingFetch = async () => {
    throw new Error('Network unreachable');
  };
  const serviceFail = new RatesService(siteConfig, { cacheManager: cache, fetchFn: failingFetch });
  const snap3 = await serviceFail.getSnapshot();
  assert.equal(snap3.cacheStatus, 'stale-cache');
  assert.equal(snap3.veRates.bcv.value, 56.2);

  // 4) Stale expirado + red caida -> fallback-local
  clock += siteConfig.cache.staleWhileRevalidateMs + 10_000;
  const snap4 = await serviceFail.getSnapshot();
  assert.equal(snap4.cacheStatus, 'fallback-local');
  assert.equal(snap4.sourceState, 'fallback');
  assert.equal(snap4.currencySources.VES, 'fallback');
});

test('projection-engine rechaza fechas X pasadas, hoy, fuera de rango o inexistentes y ordena escenarios', () => {
  const start = '2026-11-01';
  const series = Array.from({ length: 15 }, (_, idx) => ({
    date: addDaysIso(start, idx),
    rate: Number((50 + idx * 0.35).toFixed(4))
  }));

  const stats = analyzeHistory(series);
  assert.equal(stats.observations, 15);
  assert.equal(stats.trendDirection, 'upward');

  // Casos borde de fechas invalidas
  assert.throws(() => projectToTargetDate({ series, targetDate: '2026-11-10' }), /horizonte/i);
  assert.throws(() => projectToTargetDate({ series, targetDate: stats.lastDate }), /horizonte/i);
  assert.throws(() => projectToTargetDate({ series, targetDate: addDaysIso(stats.lastDate, 200) }), /horizonte/i);
  assert.throws(() => projectToTargetDate({ series, targetDate: '2026-02-30' }), /inexistente/i);

  const targetDate = addDaysIso(stats.lastDate, 30);
  const proj = projectToTargetDate({ series, targetDate });
  assert.equal(proj.horizonDays, 30);
  assert.ok(proj.scenarios.conservative < proj.scenarios.base);
  assert.ok(proj.scenarios.base < proj.scenarios.optimistic);

  // Separacion estricta: el motor matematico no emite texto narrativo ni disclaimer
  assert.equal('disclaimer' in proj, false);
  assert.equal('summary' in proj, false);

  const projSnapshotBefore = JSON.stringify(proj);
  const narrative = buildDeterministicNarrative(proj);
  assert.equal(JSON.stringify(proj), projSnapshotBefore);
  assert.equal(narrative.isFinancialAdvice, false);
  assert.match(narrative.disclaimer, /No constituyen asesoria financiera/i);
  assert.match(narrative.headline, new RegExp(targetDate));

  const aiPayload = buildAiNarrativePayload(proj);
  assert.equal(aiPayload.task, 'explain_fx_projection');
  assert.equal(aiPayload.output_format, 'json');
});

test('resolveCanonicalBaseUrl y resolvePostsOutputDir parametrizan dominio sin tocar codigo', () => {
  assert.equal(resolveCanonicalBaseUrl(siteConfig), 'https://ratecents.jw-solutions.com');
  assert.equal(
    resolveCanonicalBaseUrl({ brand: { domain: 'tasapulso.com', canonicalBaseUrl: 'https://old.local' } }),
    'https://tasapulso.com'
  );
  assert.equal(resolvePostsOutputDir(siteConfig, { outputDir: '/articulos/' }), 'articulos');
});

test('i18n resuelve cadena de idioma, normaliza variantes y tiene paridad 1:1 en los 6 JSON lazy', () => {
  assert.deepEqual(SUPPORTED_LANGS, ['es', 'en', 'pt-BR', 'pt-PT', 'fr', 'de', 'it']);
  assert.equal(normalizeLang('pt_br'), 'pt-BR');
  assert.equal(normalizeLang('pt-PT'), 'pt-PT');
  assert.equal(normalizeLang('fr-CA'), 'fr');

  const fakeStorage = {
    map: new Map([['jw_lang', 'de']]),
    getItem(k) { return this.map.get(k) ?? null; }
  };
  assert.equal(resolveLang({ search: '?lang=pt-br', storage: fakeStorage, navigatorLanguage: 'en-US' }), 'pt-BR');
  assert.equal(resolveLang({ search: '', storage: fakeStorage, navigatorLanguage: 'en-US' }), 'de');
  assert.equal(resolveLang({ search: '', storage: null, navigatorLanguage: 'it-IT' }), 'it');
  assert.equal(resolveLang({ search: '', storage: null, navigatorLanguage: 'ja-JP' }), 'es');
  assert.equal(t('footer.copyright', { brand: 'RateCents' }, 'es'), '© 2026 RateCents');

  const baseKeys = Object.keys(BASE_ES).sort();
  for (const lang of SUPPORTED_LANGS.filter((l) => l !== 'es')) {
    const fileUrl = new URL(`../data/i18n/${lang}.json`, import.meta.url);
    const dict = JSON.parse(fs.readFileSync(fileUrl, 'utf8'));
    assert.deepEqual(Object.keys(dict).sort(), baseKeys, `Paridad de claves rota en ${lang}.json`);
  }
});

test('api-client usa credentials:include, CSRF solo en memoria y degrada offline ante 401/503/fallo', async () => {
  resetCsrfTokenInMemory();
  const memStore = {
    data: new Map(),
    getItem(k) { return this.data.get(k) ?? null; },
    setItem(k, v) { this.data.set(k, String(v)); }
  };

  // 1) Fallo de red -> degradacion elegante offline sin lanzar error
  const netFailFetch = async () => { throw new Error('ECONNREFUSED'); };
  const entOffline = await fetchSessionEntitlement(siteConfig, { fetchFn: netFailFetch, storage: memStore });
  assert.equal(entOffline.tier, 'free');
  assert.equal(entOffline.mode, 'local');
  assert.equal(hasCsrfTokenInMemory(), false);

  // 2) Respuesta 401 -> modo local, sin autenticar
  const auth401Fetch = async (url, opts) => {
    assert.equal(opts.credentials, 'include');
    return { ok: false, status: 401, headers: { get: () => null }, json: async () => ({ error: 'unauth' }) };
  };
  const ent401 = await fetchSessionEntitlement(siteConfig, { fetchFn: auth401Fetch, storage: memStore });
  assert.equal(ent401.authenticated, false);
  assert.equal(ent401.httpStatus, 401);

  // 3) Respuesta 200 con CSRF -> token guardado SOLO en memoria (nunca en storage)
  const capturedCalls = [];
  const okFetch = async (url, opts) => {
    capturedCalls.push({ url, opts });
    assert.equal(opts.credentials, 'include');
    if (url.includes('/session/entitlement')) {
      return {
        ok: true,
        status: 200,
        headers: { get: (h) => (h.toLowerCase() === 'x-csrf-token' ? 'csrf_mem_secret_123' : null) },
        json: async () => ({ tier: 'free', planType: 'basic', active: false, authenticated: true })
      };
    }
    if (url.includes('/entitlements/trial')) {
      assert.equal(opts.headers['X-CSRF-Token'], 'csrf_mem_secret_123');
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ tier: 'pro', planType: 'trial_7d', active: true, expiresAt: '2026-12-12T00:00:00Z' })
      };
    }
    if (url.includes('/billing/passes/checkout')) {
      assert.equal(opts.headers['X-CSRF-Token'], 'csrf_mem_secret_123');
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ checkoutUrl: 'https://api.jw-solutions.com/checkout/rc-90d' })
      };
    }
    return { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}) };
  };

  await fetchSessionEntitlement(siteConfig, { fetchFn: okFetch, storage: memStore });
  assert.equal(hasCsrfTokenInMemory(), true);
  for (const val of memStore.data.values()) {
    assert.equal(val.includes('csrf_mem_secret_123'), false, 'CSRF nunca debe persistirse en localStorage');
  }

  const trialRes = await startTrial7d(siteConfig, { fetchFn: okFetch, storage: memStore });
  assert.equal(trialRes.ok, true);
  assert.equal(trialRes.entitlement.planType, 'trial_7d');

  const passRes = await createPassCheckout(siteConfig, '90d', { fetchFn: okFetch });
  assert.equal(passRes.ok, true);
  assert.equal(passRes.pass, '90d');

  await assert.rejects(() => createPassCheckout(siteConfig, '7d', { fetchFn: okFetch }));
  resetCsrfTokenInMemory();
});

test('computeVeSpread calcula brecha BCV vs mercado y maneja paridad o datos incompletos', () => {
  const positive = computeVeSpread({
    bcv: { value: 50, live: true },
    p2p: { value: 57.5, live: true }
  });
  assert.equal(positive.spreadPct, 15);
  assert.equal(positive.spreadAbs, 7.5);
  assert.equal(positive.direction, 'above');
  assert.equal(positive.live, true);

  const parity = computeVeSpread({
    bcv: { value: 60, live: true },
    p2p: { value: 60, live: false }
  });
  assert.equal(parity.spreadPct, 0);
  assert.equal(parity.direction, 'parity');
  assert.equal(parity.live, false);

  const below = computeVeSpread({
    bcv: { value: 100, live: true },
    p2p: { value: 95, live: true }
  });
  assert.equal(below.spreadPct, -5);
  assert.equal(below.direction, 'below');

  assert.equal(computeVeSpread({ bcv: { value: 0 }, p2p: { value: 60 } }), null);
  assert.equal(computeVeSpread(null), null);
});

test('projection-engine clasifica volatilityLevel (low/moderate/high) y expone anualizada sin narrativa', () => {
  assert.equal(classifyVolatility(0.001).level, 'low');
  assert.equal(classifyVolatility(0.007).level, 'moderate');
  assert.equal(classifyVolatility(0.02).level, 'high');

  const start = '2026-11-01';
  const lowSeries = Array.from({ length: 15 }, (_, idx) => ({
    date: addDaysIso(start, idx),
    rate: Number((50 + idx * 0.05).toFixed(4))
  }));
  const modSeries = Array.from({ length: 15 }, (_, idx) => ({
    date: addDaysIso(start, idx),
    rate: Number((50 * (idx % 2 === 0 ? 1.0 : 1.007)).toFixed(4))
  }));
  const highSeries = Array.from({ length: 15 }, (_, idx) => ({
    date: addDaysIso(start, idx),
    rate: Number((50 * (idx % 2 === 0 ? 1.0 : 1.03)).toFixed(4))
  }));

  const projLow = projectToTargetDate({ series: lowSeries, targetDate: addDaysIso(start, 25) });
  const projMod = projectToTargetDate({ series: modSeries, targetDate: addDaysIso(start, 25) });
  const projHigh = projectToTargetDate({ series: highSeries, targetDate: addDaysIso(start, 25) });

  assert.equal(projLow.volatilityLevel, 'low');
  assert.equal(projMod.volatilityLevel, 'moderate');
  assert.equal(projHigh.volatilityLevel, 'high');
  assert.ok(projLow.annualizedVolatilityPct < projMod.annualizedVolatilityPct);
  assert.ok(projMod.annualizedVolatilityPct < projHigh.annualizedVolatilityPct);
  assert.equal('volatilityLabel' in projHigh, false);
});
