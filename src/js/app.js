/**
 * Controlador principal de la pantalla de inicio (index.html).
 * Calculadora bidireccional multi-pais + vista resumida de historial/tendencia + footer de red.
 * 0 innerHTML, 0 style inline, WCAG 2.2 AA.
 */

import { loadBrowserSiteConfig, getActiveCurrencies } from '../config/site-config.js';
import { RatesService, buildBaselineHistory } from './rates-service.js';
import { parseAmount, buildUsdBaseTable, convertCurrency, formatMoney } from './calculator-engine.js';
import { addDaysIso, projectToTargetDate } from './projection-engine.js';
import { buildDeterministicNarrative } from './projection-narrative.js';
import { renderTrendChart } from './svg-chart.js';
import { renderNetworkFooter } from './network-footer.js';
import { initGa4Consent } from './ga4-consent.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDateTime(iso) {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

async function initHome() {
  const amountInput = document.getElementById('calc-amount');
  const fromSelect = document.getElementById('calc-from');
  const toSelect = document.getElementById('calc-to');
  const veRefSelect = document.getElementById('calc-ve-ref');
  const swapBtn = document.getElementById('calc-swap');
  const refreshBtn = document.getElementById('rates-refresh');
  const resultMain = document.getElementById('calc-result-main');
  const resultRate = document.getElementById('calc-result-rate');
  const resultUpdated = document.getElementById('calc-result-updated');
  const statusBadge = document.getElementById('rates-status');
  const veCardsGrid = document.getElementById('ve-rates-grid');
  const summaryChart = document.getElementById('home-trend-chart');
  const summaryMetrics = document.getElementById('home-trend-metrics');
  const summaryDisclaimer = document.getElementById('home-projection-disclaimer');
  const footerRoot = document.getElementById('network-footer');

  const cfg = await loadBrowserSiteConfig('./site.config.json');
  const currencies = getActiveCurrencies(cfg);
  const service = new RatesService(cfg);

  // Poblar selectores de monedas desde configuracion
  for (const cur of currencies) {
    const label = `${cur.code} — ${cur.name} (${cur.country})`;
    const optFrom = el('option', '', label);
    optFrom.value = cur.code;
    const optTo = el('option', '', label);
    optTo.value = cur.code;
    fromSelect.append(optFrom);
    toSelect.append(optTo);
  }
  fromSelect.value = cfg.markets.defaultFrom || 'USD';
  toSelect.value = cfg.markets.defaultTo || 'VES';

  // Poblar referencias Venezuela
  for (const ref of cfg.markets.veReferences) {
    if (ref.currency !== 'USD') continue;
    const opt = el('option', '', ref.label);
    opt.value = ref.id;
    veRefSelect.append(opt);
  }
  veRefSelect.value = cfg.markets.defaultVeReference || 'bcv';

  renderNetworkFooter(footerRoot, cfg);

  let snapshot = null;

  function renderVeCards() {
    veCardsGrid.textContent = '';
    for (const ref of cfg.markets.veReferences) {
      const rateObj = snapshot.veRates[ref.id];
      if (!rateObj) continue;
      const card = el('article', 'rate-card');
      card.dataset.ref = ref.id;
      card.append(
        el('h3', 'rate-card__title', ref.label),
        el('p', 'rate-card__value', `${formatMoney(rateObj.value, 2)} VES`),
        el('p', 'rate-card__meta', `1 ${ref.currency} · ${rateObj.live ? 'En vivo' : 'Referencia fallback'}`)
      );
      veCardsGrid.append(card);
    }
  }

  function renderConversion() {
    if (!snapshot) return;
    const rawAmt = parseAmount(amountInput.value);
    if (rawAmt === null) {
      resultMain.textContent = 'Ingresa un monto valido';
      resultRate.textContent = '—';
      return;
    }

    const usdTable = buildUsdBaseTable(currencies, snapshot.usdRates, snapshot.veRates, veRefSelect.value);
    const conv = convertCurrency({
      amount: rawAmt,
      from: fromSelect.value,
      to: toSelect.value,
      usdBaseTable: usdTable
    });

    const srcFrom = snapshot.currencySources?.[conv.from] || 'fallback';
    const srcTo = snapshot.currencySources?.[conv.to] || 'fallback';
    const usesFallback = srcFrom === 'fallback' || srcTo === 'fallback';
    const sourceTag = usesFallback ? 'Referencia local (fallback)' : 'Fuente en vivo';

    resultMain.textContent = `${formatMoney(conv.converted, 2)} ${conv.to}`;
    resultRate.textContent = `Tasa aplicada: 1 ${conv.from} = ${formatMoney(conv.effectiveRate, 4)} ${conv.to} (inversa: 1 ${conv.to} = ${formatMoney(conv.inverseRate, 4)} ${conv.from})`;
    resultUpdated.textContent = `Actualizado: ${formatDateTime(snapshot.updatedAt)} · ${sourceTag} · Cache: ${snapshot.cacheStatus}`;
  }

  function renderHomeTrendSummary() {
    if (!snapshot) return;
    const refRate = snapshot.veRates[veRefSelect.value]?.value || snapshot.veRates.bcv.value;
    const history = buildBaselineHistory(refRate, 30);
    const targetDate = addDaysIso(history[history.length - 1].date, cfg.projection.defaultHorizonDays);
    const projection = projectToTargetDate({
      series: history,
      targetDate,
      minHorizonDays: cfg.projection.minHorizonDays,
      maxHorizonDays: cfg.projection.maxHorizonDays,
      dampingFactor: cfg.projection.dampingFactor,
      volatilityMultiplier: cfg.projection.volatilityMultiplier
    });
    const narrative = buildDeterministicNarrative(projection, {
      pairLabel: `USD / VES (${veRefSelect.value.toUpperCase()})`,
      disclaimer: cfg.projection.disclaimer
    });

    renderTrendChart(summaryChart, {
      history,
      projection,
      ariaLabel: `Tendencia historica 30 dias y proyeccion a ${cfg.projection.defaultHorizonDays} dias para USD/VES`
    });

    summaryMetrics.textContent = '';
    summaryMetrics.append(
      el('p', 'summary-headline', narrative.headline),
      el('p', 'summary-body', narrative.summary)
    );
    summaryDisclaimer.textContent = narrative.disclaimer;
  }

  async function refreshRates(forceRefresh = false) {
    statusBadge.dataset.state = 'loading';
    statusBadge.textContent = 'Consultando tasas...';
    snapshot = await service.getSnapshot({ forceRefresh });
    statusBadge.dataset.state = snapshot.sourceState === 'live' ? 'live' : 'fallback';
    statusBadge.textContent = snapshot.sourceState === 'live' ? 'Datos en vivo' : 'Modo referencia local';
    renderVeCards();
    renderConversion();
    renderHomeTrendSummary();
  }

  amountInput.addEventListener('input', renderConversion);
  fromSelect.addEventListener('change', renderConversion);
  toSelect.addEventListener('change', renderConversion);
  veRefSelect.addEventListener('change', () => {
    renderConversion();
    renderHomeTrendSummary();
  });

  swapBtn.addEventListener('click', () => {
    const prevFrom = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = prevFrom;
    renderConversion();
  });

  refreshBtn.addEventListener('click', () => {
    refreshRates(true);
  });

  await refreshRates(false);
}

initHome().catch((err) => {
  const statusBadge = document.getElementById('rates-status');
  if (statusBadge) {
    statusBadge.dataset.state = 'error';
    statusBadge.textContent = `Error de inicializacion: ${err.message}`;
  }
});

initGa4Consent();
