import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  validateSiteConfig,
  getActiveCurrencies,
  getSafeNetworkItems,
  resolveCanonicalBaseUrl,
  resolvePostsOutputDir
} from '../src/config/site-config.js';
import { CacheManager } from '../src/js/cache-manager.js';
import { RatesService } from '../src/js/rates-service.js';
import { parseAmount, buildUsdBaseTable, convertCurrency, formatMoney } from '../src/js/calculator-engine.js';
import { analyzeHistory, projectToTargetDate, addDaysIso } from '../src/js/projection-engine.js';
import { buildDeterministicNarrative, buildAiNarrativePayload } from '../src/js/projection-narrative.js';
import { registerCompiled, verifyManifest, setPostStatus } from '../scripts/posts-manifest.js';
import { validatePostSource, renderPostHtml, compileAllPosts } from '../scripts/build-posts.js';

const siteConfig = JSON.parse(fs.readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));

test('site.config.json pasa validacion integral y excluye SeguBot y secciones prohibidas', () => {
  const errors = validateSiteConfig(siteConfig);
  assert.deepEqual(errors, []);

  const codes = getActiveCurrencies(siteConfig).map((c) => c.code);
  assert.deepEqual(codes, ['VES', 'USD', 'EUR', 'COP', 'CLP', 'PEN']);

  const network = getSafeNetworkItems(siteConfig);
  assert.ok(network.length >= 2);
  assert.equal(network.some((i) => i.id.includes('SeguBot')), false);
  assert.equal(network.some((i) => i.id === 'P013-TasaKambio'), false);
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

test('posts-manifest y build-posts garantizan idempotencia, canonical y bloqueos de seguridad', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p013-manifest-'));
  const manifestPath = path.join(tmpDir, 'posts-manifest.json');

  const first = registerCompiled(
    {
      slug: 'control-flujo-multimoneda-pymes',
      dateIso: '2026-11-29',
      canonicalBaseUrl: 'https://placeholder.tasakambio.local',
      projectRef: 'P001-jw-solutions-website'
    },
    manifestPath
  );
  const second = registerCompiled(
    {
      slug: 'control-flujo-multimoneda-pymes',
      dateIso: '2026-11-29',
      canonicalBaseUrl: 'https://placeholder.tasakambio.local',
      projectRef: 'P001-jw-solutions-website'
    },
    manifestPath
  );
  assert.deepEqual(first, second);
  assert.equal(setPostStatus('control-flujo-multimoneda-pymes', 'DEPLOYED', manifestPath), true);
  assert.deepEqual(verifyManifest(manifestPath), []);

  for (const forbiddenSlug of ['tasas-de-cambio-bcv-hoy', 'comision-para-retiro-de-dolares-en-bancos']) {
    assert.throws(() =>
      registerCompiled(
        {
          slug: forbiddenSlug,
          dateIso: '2026-11-29',
          canonicalBaseUrl: 'https://placeholder.tasakambio.local',
          projectRef: 'P001-jw-solutions-website'
        },
        manifestPath
      )
    );
  }

  assert.throws(() =>
    registerCompiled(
      {
        slug: 'articulo-segubot-bloqueado',
        dateIso: '2026-11-29',
        canonicalBaseUrl: 'https://placeholder.tasakambio.local',
        projectRef: 'P014-SeguBot'
      },
      manifestPath
    )
  );

  const piiErrors = validatePostSource({
    slug: 'post-con-correo',
    date: '2026-11-29',
    title: 'Prueba',
    description: 'Desc',
    tag: 'BI',
    project_ref: 'P001-jw-solutions-website',
    body: [{ h: 'Contacto', p: ['Escribir a persona@ejemplo.com'] }]
  });
  assert.ok(piiErrors.some((e) => /PII/i.test(e)));

  const template = fs.readFileSync(new URL('../content/templates/post.template.html', import.meta.url), 'utf8');
  const html = renderPostHtml(
    {
      slug: 'guia-bi-multimoneda',
      date: '2026-11-29',
      title: 'Guia BI <Multimoneda>',
      description: 'Control de tasas para PYMEs',
      tag: 'BI',
      project_ref: 'P001-jw-solutions-website',
      body: [{ h: 'Resumen', p: ['Texto escapado & seguro.'] }]
    },
    template,
    siteConfig
  );
  assert.match(html, /<link rel="canonical" href="https:\/\/ratecents\.jw-solutions\.com\/posts\/guia-bi-multimoneda\/">/);
  assert.match(html, /&lt;Multimoneda&gt;/);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('cambio de dominio y outputDir en configuracion migra HTML y manifiesto sin tocar codigo', () => {
  assert.equal(resolveCanonicalBaseUrl(siteConfig), 'https://ratecents.jw-solutions.com');
  assert.equal(
    resolveCanonicalBaseUrl({ brand: { domain: 'tasapulso.com', canonicalBaseUrl: 'https://old.local' } }),
    'https://tasapulso.com'
  );
  assert.equal(resolvePostsOutputDir(siteConfig, { outputDir: '/articulos/' }), 'articulos');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p013-domain-switch-'));
  fs.mkdirSync(path.join(tmpRoot, 'content', 'posts'), { recursive: true });
  fs.mkdirSync(path.join(tmpRoot, 'content', 'templates'), { recursive: true });

  const templateSrc = fs.readFileSync(new URL('../content/templates/post.template.html', import.meta.url), 'utf8');
  fs.writeFileSync(path.join(tmpRoot, 'content', 'templates', 'post.template.html'), templateSrc, 'utf8');

  const cfgA = structuredClone(siteConfig);
  cfgA.brand.domain = null;
  cfgA.brand.canonicalBaseUrl = 'https://staging.example.invalid';
  fs.writeFileSync(path.join(tmpRoot, 'site.config.json'), JSON.stringify(cfgA, null, 2), 'utf8');

  const postsCfg = {
    version: '1.0.0',
    outputDir: 'articulos',
    sourcesDir: 'content/posts',
    manifestPath: 'content/posts-manifest.json'
  };
  fs.writeFileSync(path.join(tmpRoot, 'content', 'posts-config.json'), JSON.stringify(postsCfg, null, 2), 'utf8');
  fs.writeFileSync(
    path.join(tmpRoot, 'content', 'posts', 'prueba-dominio.json'),
    JSON.stringify({
      slug: 'prueba-dominio',
      date: '2026-11-29',
      tag: 'BI',
      project_ref: 'P001-jw-solutions-website',
      title: 'Prueba cambio de dominio',
      description: 'Validacion de canonical parametrizado',
      body: [{ h: 'Seccion', p: ['Contenido limpio de prueba.'] }]
    }),
    'utf8'
  );

  // Compilacion inicial con dominio staging
  assert.deepEqual(compileAllPosts({ rootDir: tmpRoot }), ['prueba-dominio']);
  let htmlOut = fs.readFileSync(path.join(tmpRoot, 'articulos', 'prueba-dominio', 'index.html'), 'utf8');
  assert.match(htmlOut, /<link rel="canonical" href="https:\/\/staging\.example\.invalid\/articulos\/prueba-dominio\/">/);

  // Cambio de dominio definitivo solo en site.config.json y recompilacion idempotente
  const cfgB = structuredClone(cfgA);
  cfgB.brand.workingName = 'TasaPulso';
  cfgB.brand.domain = 'tasapulso.com';
  fs.writeFileSync(path.join(tmpRoot, 'site.config.json'), JSON.stringify(cfgB, null, 2), 'utf8');

  assert.deepEqual(compileAllPosts({ rootDir: tmpRoot }), ['prueba-dominio']);
  htmlOut = fs.readFileSync(path.join(tmpRoot, 'articulos', 'prueba-dominio', 'index.html'), 'utf8');
  assert.match(htmlOut, /<link rel="canonical" href="https:\/\/tasapulso\.com\/articulos\/prueba-dominio\/">/);
  assert.match(htmlOut, /TasaPulso/);

  const manifest = JSON.parse(fs.readFileSync(path.join(tmpRoot, 'content', 'posts-manifest.json'), 'utf8'));
  assert.equal(manifest.posts.length, 1);
  assert.equal(manifest.posts[0].canonical_url, 'https://tasapulso.com/articulos/prueba-dominio/');
  assert.deepEqual(verifyManifest(path.join(tmpRoot, 'content', 'posts-manifest.json')), []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});
