/**
 * Controlador principal de la pantalla de inicio (index.html).
 * Calculadora bidireccional multi-pais + vista resumida colapsable + i18n en 7 idiomas + footer 1x4.
 * Construccion DOM segura via dom-safe.js (WCAG 2.2 AAA).
 */

import { loadBrowserSiteConfig, getActiveCurrencies } from '../config/site-config.js';
import { RatesService, buildBaselineHistory, computeVeSpread } from './rates-service.js';
import { parseAmount, buildUsdBaseTable, convertCurrency, formatMoney } from './calculator-engine.js';
import { addDaysIso, projectToTargetDate } from './projection-engine.js';
import { buildDeterministicNarrative } from './projection-narrative.js';
import { renderTrendChart } from './svg-chart.js';
import { renderNetworkFooter } from './network-footer.js';
import { initGa4Consent } from './ga4-consent.js';
import { el, clearNode, cleanInput } from './dom-safe.js';
import { initUiShell } from './ui-shell.js';
import { initDisclosures } from './disclosure.js';
import { initI18n, t, getIntlLocale } from './i18n.js';
import { initProFunnel } from './pro-funnel.js';
import { copyToClipboard } from './modal-dialog.js';

function formatDateTime(iso, locale) {
  const date = iso ? new Date(iso) : new Date();
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

async function initHome() {
  initUiShell();
  initDisclosures();
  await initI18n();

  const amountInput = document.getElementById('calc-amount');
  const fromSelect = document.getElementById('calc-from');
  const toSelect = document.getElementById('calc-to');
  const veRefSelect = document.getElementById('calc-ve-ref');
  const swapBtn = document.getElementById('calc-swap');
  const refreshBtn = document.getElementById('rates-refresh');
  const resultMain = document.getElementById('calc-result-main');
  const resultRate = document.getElementById('calc-result-rate');
  const resultUpdated = document.getElementById('calc-result-updated');
  const spreadPill = document.getElementById('calc-spread-pill');
  const copySummaryBtn = document.getElementById('rc-copy-summary-btn');
  const copyStatusEl = document.getElementById('calc-copy-status');
  const quickChips = Array.from(document.querySelectorAll('.quick-chip[data-quick-amount]'));
  const statusBadge = document.getElementById('rates-status');
  const veCardsGrid = document.getElementById('ve-rates-grid');
  const summaryChart = document.getElementById('home-trend-chart');
  const summaryMetrics = document.getElementById('home-trend-metrics');
  const summaryDisclaimer = document.getElementById('home-projection-disclaimer');
  const footerRoot = document.getElementById('network-footer');
  const wgFrom = document.getElementById('wg-from');
  const wgTo = document.getElementById('wg-to');
  const wgAmount = document.getElementById('wg-amount');
  const wgCode = document.getElementById('rc-widget-code');
  const wgCopyBtn = document.getElementById('rc-copy-widget-btn');
  const wgCopyStatus = document.getElementById('rc-widget-copy-status');

  const cfg = await loadBrowserSiteConfig('./site.config.json');
  const currencies = getActiveCurrencies(cfg);
  const service = new RatesService(cfg);

  for (const cur of currencies) {
    const label = `${cur.code} — ${cur.name} (${cur.country})`;
    const optFrom = el('option', '', label);
    optFrom.value = cur.code;
    const optTo = el('option', '', label);
    optTo.value = cur.code;
    fromSelect.append(optFrom);
    toSelect.append(optTo);
    if (wgFrom && wgTo) {
      const wFrom = el('option', '', `${cur.code} — ${cur.name}`);
      wFrom.value = cur.code;
      const wTo = el('option', '', `${cur.code} — ${cur.name}`);
      wTo.value = cur.code;
      wgFrom.append(wFrom);
      wgTo.append(wTo);
    }
  }
  const validCodes = new Set(currencies.map((c) => c.code));
  const queryParams = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const qFrom = queryParams?.get('from')?.toUpperCase();
  const qTo = queryParams?.get('to')?.toUpperCase();
  fromSelect.value = qFrom && validCodes.has(qFrom) ? qFrom : (cfg.markets.defaultFrom || 'USD');
  toSelect.value = qTo && validCodes.has(qTo) ? qTo : (cfg.markets.defaultTo || 'VES');

  function updateWidgetSnippet() {
    if (!wgFrom || !wgTo || !wgAmount || !wgCode) return;
    const safeAmt = parseAmount(cleanInput(wgAmount.value, { rejectOverflow: true }) || '');
    const amtParam = safeAmt !== null && safeAmt > 0 ? String(safeAmt) : '100';
    const baseOrigin = cfg.brand.canonicalBaseUrl.replace(/\/$/, '');
    const srcUrl = `${baseOrigin}/widget.html?from=${encodeURIComponent(wgFrom.value)}&to=${encodeURIComponent(wgTo.value)}&amount=${encodeURIComponent(amtParam)}`;
    wgCode.value = `<iframe src="${srcUrl}" title="RateCents" width="100%" height="360" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
  }

  if (wgFrom && wgTo && wgAmount) {
    wgFrom.value = fromSelect.value;
    wgTo.value = toSelect.value;
    updateWidgetSnippet();
    wgFrom.addEventListener('change', updateWidgetSnippet);
    wgTo.addEventListener('change', updateWidgetSnippet);
    wgAmount.addEventListener('input', updateWidgetSnippet);
  }

  if (wgCopyBtn && wgCode) {
    wgCopyBtn.addEventListener('click', async () => {
      await copyToClipboard(wgCode.value, wgCopyStatus, t('widgetGen.copyOk'), t('widgetGen.copyFail'));
    });
  }

  for (const ref of cfg.markets.veReferences) {
    if (ref.currency !== 'USD') continue;
    const opt = el('option', '', ref.label);
    opt.value = ref.id;
    veRefSelect.append(opt);
  }
  veRefSelect.value = cfg.markets.defaultVeReference || 'bcv';

  renderNetworkFooter(footerRoot, cfg);
  initProFunnel(cfg, {
    getSummaryText: (pass) => `${resultMain.textContent} · ${resultRate.textContent} · RateCents (${pass})`
  });

  let snapshot = null;
  let lastStatusKey = 'status.init';
  let lastStatusVars = {};
  let lastSummaryPayload = '';

  function syncQuickChips(rawValue) {
    const parsed = parseAmount(cleanInput(rawValue, { rejectOverflow: true }) || '');
    for (const chip of quickChips) {
      const chipVal = Number(chip.dataset.quickAmount);
      const active = parsed !== null && Number.isFinite(chipVal) && Math.abs(parsed - chipVal) < 1e-9;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function renderSpreadPill(fromCode, toCode, locale) {
    if (!spreadPill) return;
    const involvesVes = fromCode === 'VES' || toCode === 'VES';
    const spread = involvesVes && snapshot ? computeVeSpread(snapshot.veRates) : null;
    if (!spread) {
      spreadPill.hidden = true;
      spreadPill.textContent = '';
      delete spreadPill.dataset.direction;
      return;
    }
    const sign = spread.spreadPct > 0 ? '+' : '';
    spreadPill.dataset.direction = spread.direction;
    spreadPill.textContent = t('calc.spreadPill', {
      sign,
      pct: formatMoney(spread.spreadPct, 2, locale)
    });
    spreadPill.hidden = false;
  }

  function setStatus(state, key, vars = {}) {
    lastStatusKey = key;
    lastStatusVars = vars;
    statusBadge.dataset.state = state;
    statusBadge.textContent = t(key, vars);
  }

  function renderVeCards() {
    if (!snapshot) return;
    const locale = getIntlLocale();
    clearNode(veCardsGrid);
    for (const ref of cfg.markets.veReferences) {
      const rateObj = snapshot.veRates[ref.id];
      if (!rateObj) continue;
      const card = el('article', 'rate-card');
      card.dataset.ref = ref.id;
      const stateText = rateObj.live ? t('veRefs.liveTag') : t('veRefs.fallbackTag');
      card.append(
        el('h3', 'rate-card__title', ref.label),
        el('p', 'rate-card__value', `${formatMoney(rateObj.value, 2, locale)} VES`),
        el('p', 'rate-card__meta', t('veRefs.cardMeta', { currency: ref.currency, state: stateText }))
      );
      veCardsGrid.append(card);
    }
  }

  function renderConversion() {
    if (!snapshot) return;
    const locale = getIntlLocale();
    const safeRaw = cleanInput(amountInput.value, { rejectOverflow: true });
    const rawAmt = safeRaw === null ? null : parseAmount(safeRaw);
    syncQuickChips(amountInput.value);
    if (rawAmt === null) {
      resultMain.textContent = t('calc.invalidAmount');
      resultRate.textContent = '—';
      lastSummaryPayload = '';
      renderSpreadPill(fromSelect.value, toSelect.value, locale);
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
    const sourceTag = usesFallback ? t('source.fallback') : t('source.live');
    const formattedTime = formatDateTime(snapshot.updatedAt, locale);
    const formattedAmount = formatMoney(rawAmt, 2, locale);
    const formattedConverted = formatMoney(conv.converted, 2, locale);
    const formattedRate = formatMoney(conv.effectiveRate, 4, locale);

    resultMain.textContent = `${formattedConverted} ${conv.to}`;
    resultRate.textContent = t('calc.appliedRate', {
      from: conv.from,
      to: conv.to,
      rate: formattedRate,
      inverse: formatMoney(conv.inverseRate, 4, locale)
    });
    resultUpdated.textContent = t('calc.updatedLine', {
      time: formattedTime,
      source: sourceTag,
      cache: snapshot.cacheStatus
    });
    lastSummaryPayload = t('calc.copySummaryTemplate', {
      amount: formattedAmount,
      from: conv.from,
      converted: formattedConverted,
      to: conv.to,
      rate: formattedRate,
      source: sourceTag,
      time: formattedTime,
      domain: cfg.brand.domain
    });
    renderSpreadPill(conv.from, conv.to, locale);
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
      disclaimer: cfg.projection.disclaimer,
      translate: t
    });

    renderTrendChart(summaryChart, {
      history,
      projection,
      ariaLabel: t('trend.chartAria', { days: cfg.projection.defaultHorizonDays }),
      locale: getIntlLocale(),
      translate: t
    });

    clearNode(summaryMetrics);
    summaryMetrics.append(
      el('p', 'summary-headline', narrative.headline),
      el('p', 'summary-body', narrative.summary)
    );
    summaryDisclaimer.textContent = narrative.disclaimer;
  }

  async function refreshRates(forceRefresh = false) {
    setStatus('loading', 'status.loading');
    snapshot = await service.getSnapshot({ forceRefresh });
    if (snapshot.sourceState === 'live') {
      setStatus('live', 'status.live');
    } else {
      setStatus('fallback', 'status.fallback');
    }
    renderVeCards();
    renderConversion();
    renderHomeTrendSummary();
  }

  window.addEventListener('rc:lang', () => {
    statusBadge.textContent = t(lastStatusKey, lastStatusVars);
    renderNetworkFooter(footerRoot, cfg);
  initProFunnel(cfg, {
    getSummaryText: (pass) => `${resultMain.textContent} · ${resultRate.textContent} · RateCents (${pass})`
  });
    renderVeCards();
    renderConversion();
    renderHomeTrendSummary();
  });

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

  for (const chip of quickChips) {
    chip.addEventListener('click', () => {
      const val = chip.dataset.quickAmount;
      if (!val) return;
      amountInput.value = val;
      if (copyStatusEl) copyStatusEl.textContent = '';
      renderConversion();
    });
  }

  if (copySummaryBtn) {
    copySummaryBtn.addEventListener('click', async () => {
      const textToCopy = lastSummaryPayload || `${resultMain.textContent} | ${resultRate.textContent} | ${cfg.brand.domain}`;
      await copyToClipboard(textToCopy, copyStatusEl, t('calc.copyOk'), t('calc.copyFail'));
    });
  }

  refreshBtn.addEventListener('click', () => {
    refreshRates(true);
  });

  await refreshRates(false);
}

initHome().catch((err) => {
  const statusBadge = document.getElementById('rates-status');
  if (statusBadge) {
    statusBadge.dataset.state = 'error';
    statusBadge.textContent = t('status.error', { msg: err.message });
  }
});

initGa4Consent();

if (
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  typeof location !== 'undefined' &&
  (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
