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
  fetchPaymentChannels,
  fetchSessionEntitlement,
  registerAccount,
  loginAccount,
  logoutAccount,
  startTrial7d,
  createPassCheckout,
  getOrderStatus,
  reportOrderTxid,
  hasCsrfTokenInMemory,
  resetCsrfTokenInMemory
} from '../src/js/api-client.js';
import {
  resolveInitialPair,
  saveUserPairPreference,
  readPinnedShortcut,
  savePinnedShortcut,
  clearPinnedShortcut,
  isMatchingPinnedShortcut,
  shouldShowVeStrip
} from '../src/js/locale-context.js';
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

test('api-client usa contrato real /api/*, credentials:include, CSRF solo en memoria y degrada offline', async () => {
  resetCsrfTokenInMemory();
  const memStore = {
    data: new Map(),
    getItem(k) { return this.data.get(k) ?? null; },
    setItem(k, v) { this.data.set(k, String(v)); }
  };

  // 1) Fallo de red -> degradacion elegante offline y catalogo determinista
  const netFailFetch = async () => { throw new Error('ECONNREFUSED'); };
  const catOffline = await fetchPaymentChannels(siteConfig, { fetchFn: netFailFetch });
  assert.equal(catOffline.live, false);
  assert.equal(catOffline.plans.pro_30d.amount_usd, '12.00');
  assert.equal(catOffline.plans.pro_90d.amount_usd, '30.00');
  assert.equal(catOffline.plans.pro_365d.amount_usd, '99.00');

  const entOffline = await fetchSessionEntitlement(siteConfig, { fetchFn: netFailFetch, storage: memStore });
  assert.equal(entOffline.tier, 'free');
  assert.equal(entOffline.mode, 'local');
  assert.equal(hasCsrfTokenInMemory(), false);

  // 2) Respuesta 401 en /api/me -> modo local, sin autenticar
  const auth401Fetch = async (url, opts) => {
    assert.ok(url.endsWith('/api/me'));
    assert.equal(opts.credentials, 'include');
    return { ok: false, status: 401, headers: { get: () => null }, json: async () => ({ detail: 'Not authenticated' }) };
  };
  const ent401 = await fetchSessionEntitlement(siteConfig, { fetchFn: auth401Fetch, storage: memStore });
  assert.equal(ent401.authenticated, false);
  assert.equal(ent401.httpStatus, 401);

  // 3) Flujo completo real contra /api/payments/channels, /api/auth/login, /api/me, /api/subscriptions/trial, /api/payments/orders
  const okFetch = async (url, opts) => {
    if (url.endsWith('/api/payments/channels')) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          plans: {
            pro_30d: { id: 'pro_30d', days: 30, amount_usd: '12.00', currency: 'USD' },
            pro_90d: { id: 'pro_90d', days: 90, amount_usd: '30.00', currency: 'USD' },
            pro_365d: { id: 'pro_365d', days: 365, amount_usd: '99.00', currency: 'USD' }
          },
          channels: {
            binance_p2p: { enabled: true },
            paypal_checkout: { enabled: true },
            crypto_gateway: { enabled: true }
          }
        })
      };
    }
    assert.equal(opts.credentials, 'include');
    if (url.endsWith('/api/auth/login')) {
      const body = JSON.parse(opts.body);
      assert.deepEqual(Object.keys(body).sort(), ['email', 'password']);
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ ok: true, csrf_token: 'csrf_mem_secret_123', plan: 'free' })
      };
    }
    if (url.endsWith('/api/me')) {
      assert.equal(opts.headers['X-CSRF-Token'], 'csrf_mem_secret_123');
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ email: 'user@example.invalid', plan: 'free', pro_active: false, plan_id: 'free', trial_auto_activated: false, expires_at: null })
      };
    }
    if (url.endsWith('/api/subscriptions/trial')) {
      const body = JSON.parse(opts.body);
      assert.deepEqual(Object.keys(body), ['device_fingerprint']);
      assert.equal(opts.headers['X-CSRF-Token'], 'csrf_mem_secret_123');
      return {
        ok: true,
        status: 201,
        headers: { get: () => null },
        json: async () => ({ ok: true, plan: 'pro', plan_id: 'trial_7d', expires_at: '2026-12-12T00:00:00Z' })
      };
    }
    if (url.endsWith('/api/payments/orders')) {
      const body = JSON.parse(opts.body);
      assert.deepEqual(Object.keys(body).sort(), ['channel', 'plan_id']);
      assert.equal(body.plan_id, 'pro_90d');
      assert.equal(body.channel, 'paypal_checkout');
      assert.equal(opts.headers['X-CSRF-Token'], 'csrf_mem_secret_123');
      return {
        ok: true,
        status: 201,
        headers: { get: () => null },
        json: async () => ({
          order_code: 'JW-ABC234567',
          plan_id: 'pro_90d',
          channel: 'paypal_checkout',
          amount_usd: '30.00',
          currency: 'USD',
          status: 'PENDING',
          checkout_url: 'https://www.paypal.com/checkoutnow?token=ORDER123'
        })
      };
    }
    if (url.endsWith('/api/payments/orders/JW-ABC234567')) {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ order_code: 'JW-ABC234567', status: 'PAID', amount_usd: '30.00', currency: 'USD' })
      };
    }
    if (url.endsWith('/api/payments/orders/JW-ABC234567/report')) {
      const body = JSON.parse(opts.body);
      assert.deepEqual(Object.keys(body), ['txid']);
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ ok: true, status: 'CANDIDATE', activated: false })
      };
    }
    if (url.endsWith('/api/auth/logout')) {
      return { ok: true, status: 204, headers: { get: () => null }, json: async () => null };
    }
    return { ok: false, status: 503, headers: { get: () => null }, json: async () => ({}) };
  };

  const catLive = await fetchPaymentChannels(siteConfig, { fetchFn: okFetch });
  assert.equal(catLive.live, true);
  assert.equal(catLive.channels.crypto_gateway.enabled, true);

  const loginRes = await loginAccount(siteConfig, { email: 'user@example.invalid', password: 'PasswordSeguro123!' }, { fetchFn: okFetch, storage: memStore });
  assert.equal(loginRes.ok, true);
  assert.equal(hasCsrfTokenInMemory(), true);
  for (const val of memStore.data.values()) {
    assert.equal(val.includes('csrf_mem_secret_123'), false, 'CSRF nunca debe persistirse en localStorage');
  }

  const trialRes = await startTrial7d(siteConfig, { fetchFn: okFetch, storage: memStore, deviceFingerprint: 'fp_test_123' });
  assert.equal(trialRes.ok, true);
  assert.equal(trialRes.entitlement.planType, 'trial_7d');

  const passRes = await createPassCheckout(siteConfig, '90d', { channel: 'paypal_checkout', fetchFn: okFetch });
  assert.equal(passRes.ok, true);
  assert.equal(passRes.planId, 'pro_90d');
  assert.equal(passRes.checkoutUrl, 'https://www.paypal.com/checkoutnow?token=ORDER123');

  const statusRes = await getOrderStatus(siteConfig, 'JW-ABC234567', { fetchFn: okFetch });
  assert.equal(statusRes.ok, true);
  assert.equal(statusRes.paid, true);

  const repBad = await reportOrderTxid(siteConfig, 'JW-ABC234567', '123', { fetchFn: okFetch });
  assert.equal(repBad.invalidTxid, true);
  const repOk = await reportOrderTxid(siteConfig, 'JW-ABC234567', 'TXID_VALID_987654', { fetchFn: okFetch });
  assert.equal(repOk.ok, true);

  await assert.rejects(() => createPassCheckout(siteConfig, '7d', { fetchFn: okFetch }));
  await assert.rejects(() => createPassCheckout(siteConfig, '30d', { channel: 'pago_movil', fetchFn: okFetch }));

  await logoutAccount(siteConfig, { fetchFn: okFetch, storage: memStore });
  assert.equal(hasCsrfTokenInMemory(), false);
  assert.equal(typeof registerAccount, 'function');
});

test('locale-context resuelve presets geo/locale, prioridad URL > localStorage > region y visibilidad VE', () => {
  const validCodes = new Set(['VES', 'USD', 'EUR', 'COP', 'CLP', 'PEN']);
  const memStore = {
    data: new Map(),
    getItem(k) { return this.data.get(k) ?? null; },
    setItem(k, v) { this.data.set(k, String(v)); }
  };

  // 1) Venezuela -> USD -> VES + franja VE visible
  const veCtx = resolveInitialPair({ search: '', storage: memStore, lang: 'es', timeZone: 'America/Caracas', navigatorLanguage: 'es-VE', validCodes });
  assert.equal(veCtx.from, 'USD');
  assert.equal(veCtx.to, 'VES');
  assert.equal(veCtx.showVeStrip, true);

  // 2) Colombia -> COP -> USD + franja VE oculta por defecto
  const coCtx = resolveInitialPair({ search: '', storage: memStore, lang: 'es', timeZone: 'America/Bogota', navigatorLanguage: 'es-CO', validCodes });
  assert.equal(coCtx.from, 'COP');
  assert.equal(coCtx.to, 'USD');
  assert.equal(coCtx.showVeStrip, false);

  // 3) Internacional -> USD -> EUR + franja VE oculta
  const usCtx = resolveInitialPair({ search: '', storage: memStore, lang: 'en', timeZone: 'America/New_York', navigatorLanguage: 'en-US', validCodes });
  assert.equal(usCtx.from, 'USD');
  assert.equal(usCtx.to, 'EUR');
  assert.equal(usCtx.showVeStrip, false);
  assert.equal(shouldShowVeStrip('USD', 'VES', 'INTL'), true);
  assert.equal(shouldShowVeStrip('USD', 'EUR', 'INTL'), false);

  // 4) Preferencia guardada en localStorage prevalece sobre region
  saveUserPairPreference('EUR', 'PEN', memStore);
  const storedCtx = resolveInitialPair({ search: '', storage: memStore, lang: 'es', timeZone: 'America/Caracas', navigatorLanguage: 'es-VE', validCodes });
  assert.equal(storedCtx.from, 'EUR');
  assert.equal(storedCtx.to, 'PEN');
  assert.equal(storedCtx.source, 'storage');

  // 5) Parametros URL prevalecen sobre localStorage
  const urlCtx = resolveInitialPair({ search: '?from=CLP&to=VES', storage: memStore, lang: 'en', timeZone: 'America/New_York', validCodes });
  assert.equal(urlCtx.from, 'CLP');
  assert.equal(urlCtx.to, 'VES');
  assert.equal(urlCtx.source, 'url');
  assert.equal(urlCtx.showVeStrip, true);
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

test('locale-context gestiona acceso rapido anclado (rc_pinned_shortcut_v1) con prioridad URL > Anclado > Storage', () => {
  const validCodes = new Set(['VES', 'USD', 'EUR', 'COP', 'CLP', 'PEN']);
  const memStore = {
    data: new Map(),
    getItem(k) { return this.data.get(k) ?? null; },
    setItem(k, v) { this.data.set(k, String(v)); },
    removeItem(k) { this.data.delete(k); }
  };

  saveUserPairPreference('EUR', 'PEN', memStore);
  const savedPin = savePinnedShortcut({ from: 'USD', to: 'VES', veRef: 'p2p', amount: '250' }, memStore);
  assert.deepEqual(savedPin, { from: 'USD', to: 'VES', veRef: 'p2p', amount: '250' });
  assert.deepEqual(readPinnedShortcut(memStore, validCodes), savedPin);
  assert.equal(isMatchingPinnedShortcut(savedPin, { from: 'USD', to: 'VES', veRef: 'p2p' }), true);
  assert.equal(isMatchingPinnedShortcut(savedPin, { from: 'USD', to: 'VES', veRef: 'bcv' }), false);

  // Acceso anclado prevalece sobre rc_user_pair_v1
  const pinnedCtx = resolveInitialPair({ search: '', storage: memStore, lang: 'en', timeZone: 'America/New_York', validCodes });
  assert.equal(pinnedCtx.source, 'pinned');
  assert.equal(pinnedCtx.from, 'USD');
  assert.equal(pinnedCtx.to, 'VES');
  assert.equal(pinnedCtx.veRef, 'p2p');
  assert.equal(pinnedCtx.amount, '250');

  // Parametros URL prevalecen sobre acceso anclado
  const urlCtx = resolveInitialPair({ search: '?from=COP&to=CLP', storage: memStore, lang: 'es', timeZone: 'America/Caracas', validCodes });
  assert.equal(urlCtx.source, 'url');
  assert.equal(urlCtx.from, 'COP');
  assert.equal(urlCtx.to, 'CLP');

  // Desanclar devuelve prioridad a rc_user_pair_v1
  assert.equal(clearPinnedShortcut(memStore), true);
  assert.equal(readPinnedShortcut(memStore, validCodes), null);
  const afterClear = resolveInitialPair({ search: '', storage: memStore, lang: 'en', timeZone: 'America/New_York', validCodes });
  assert.equal(afterClear.source, 'storage');
  assert.equal(afterClear.from, 'EUR');
  assert.equal(afterClear.to, 'PEN');
});
