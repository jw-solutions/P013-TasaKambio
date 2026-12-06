/**
 * Controlador de la vista dedicada de Historial y Proyeccion a Fecha Futura X (proyeccion.html).
 * Separa estrictamente la capa matematica de la narrativa e integra i18n en 7 idiomas y disclosure.js.
 */

import { loadBrowserSiteConfig } from '../config/site-config.js';
import { RatesService, buildBaselineHistory } from './rates-service.js';
import { addDaysIso, projectToTargetDate } from './projection-engine.js';
import { buildDeterministicNarrative } from './projection-narrative.js';
import { formatMoney } from './calculator-engine.js';
import { renderTrendChart } from './svg-chart.js';
import { renderNetworkFooter } from './network-footer.js';
import { initGa4Consent } from './ga4-consent.js';
import { el, clearNode, cleanInput } from './dom-safe.js';
import { initUiShell } from './ui-shell.js';
import { initDisclosures } from './disclosure.js';
import { initI18n, t, getIntlLocale, getCurrentLang } from './i18n.js';
import { initProFunnel } from './pro-funnel.js';
import { resolveInitialPair } from './locale-context.js';

async function initProjectionPage() {
  initUiShell();
  initDisclosures();
  await initI18n();

  const refSelect = document.getElementById('proj-ve-ref');
  const dateInput = document.getElementById('proj-target-date');
  const errorBox = document.getElementById('proj-error');
  const chartBox = document.getElementById('proj-chart');
  const volatilityBadge = document.getElementById('proj-volatility-badge');
  const scenariosBox = document.getElementById('proj-scenarios');
  const checkpointsBody = document.getElementById('proj-checkpoints-body');
  const narrativeHeadline = document.getElementById('proj-narrative-headline');
  const narrativeSummary = document.getElementById('proj-narrative-summary');
  const narrativeBand = document.getElementById('proj-narrative-band');
  const narrativeMethod = document.getElementById('proj-narrative-method');
  const disclaimerEl = document.getElementById('proj-disclaimer');
  const footerRoot = document.getElementById('network-footer');

  const cfg = await loadBrowserSiteConfig('./site.config.json');
  const service = new RatesService(cfg);
  const snapshot = await service.getSnapshot();

  renderNetworkFooter(footerRoot, cfg);
  initProFunnel(cfg, {
    getSummaryText: (pass) => `${narrativeHeadline.textContent || 'RateCents'} · ${narrativeBand.textContent || ''} (${pass})`
  });

  for (const ref of cfg.markets.veReferences) {
    const opt = el('option', '', `${ref.label} (${ref.currency} → VES)`);
    opt.value = ref.id;
    refSelect.append(opt);
  }
  const initCtx = resolveInitialPair({ lang: getCurrentLang() });
  const preferredRef = (initCtx.from === 'EUR' || initCtx.to === 'EUR') ? 'eur_bcv' : (cfg.markets.defaultVeReference || 'bcv');
  refSelect.value = snapshot.veRates[preferredRef] ? preferredRef : (cfg.markets.defaultVeReference || 'bcv');

  const todayIso = new Date().toISOString().slice(0, 10);
  const minDate = addDaysIso(todayIso, cfg.projection.minHorizonDays);
  const maxDate = addDaysIso(todayIso, cfg.projection.maxHorizonDays);
  const defaultDate = addDaysIso(todayIso, cfg.projection.defaultHorizonDays);

  dateInput.min = minDate;
  dateInput.max = maxDate;
  dateInput.value = defaultDate;

  function renderProjection() {
    const locale = getIntlLocale();
    errorBox.hidden = true;
    errorBox.textContent = '';

    const refId = refSelect.value;
    const refData = snapshot.veRates[refId] || snapshot.veRates.bcv;
    const history = buildBaselineHistory(refData.value, 30, todayIso);

    try {
      const safeTargetDate = cleanInput(dateInput.value, { rejectOverflow: true }) || '';
      const result = projectToTargetDate({
        series: history,
        targetDate: safeTargetDate,
        minHorizonDays: cfg.projection.minHorizonDays,
        maxHorizonDays: cfg.projection.maxHorizonDays,
        dampingFactor: cfg.projection.dampingFactor,
        volatilityMultiplier: cfg.projection.volatilityMultiplier
      });

      const narrative = buildDeterministicNarrative(result, {
        pairLabel: `${refData.currency} / VES (${refData.label})`,
        disclaimer: cfg.projection.disclaimer,
        translate: t
      });

      renderTrendChart(chartBox, {
        history,
        projection: result,
        ariaLabel: t('proj.chartAria', { date: result.targetDate }),
        locale,
        translate: t
      });

      if (volatilityBadge) {
        const volLevel = result.volatilityLevel || 'low';
        volatilityBadge.dataset.level = volLevel;
        volatilityBadge.textContent = t(`proj.vol.${volLevel}`, {
          daily: formatMoney(result.dailyVolatilityPct, 2, locale),
          annual: formatMoney(result.annualizedVolatilityPct, 1, locale)
        });
      }

      clearNode(scenariosBox);
      const sign = result.baseChangePct >= 0 ? '+' : '';
      const items = [
        { key: 'conservative', title: t('proj.scConservative'), val: result.scenarios.conservative, note: t('proj.scConservativeNote') },
        { key: 'base', title: t('proj.scBase'), val: result.scenarios.base, note: t('proj.scBaseNote', { sign, pct: result.baseChangePct }) },
        { key: 'optimistic', title: t('proj.scOptimistic'), val: result.scenarios.optimistic, note: t('proj.scOptimisticNote') }
      ];
      for (const s of items) {
        const card = el('article', 'scenario-card');
        card.dataset.scenario = s.key;
        card.append(
          el('h3', 'scenario-card__title', s.title),
          el('p', 'scenario-card__value', `${formatMoney(s.val, 2, locale)} VES`),
          el('p', 'scenario-card__note', s.note)
        );
        scenariosBox.append(card);
      }

      clearNode(checkpointsBody);
      for (const cp of result.checkpoints) {
        const tr = el('tr');
        tr.append(
          el('td', '', cp.date),
          el('td', '', `+${cp.dayOffset} d`),
          el('td', '', `${formatMoney(cp.conservative, 2, locale)} VES`),
          el('td', '', `${formatMoney(cp.base, 2, locale)} VES`),
          el('td', '', `${formatMoney(cp.optimistic, 2, locale)} VES`)
        );
        checkpointsBody.append(tr);
      }

      narrativeHeadline.textContent = narrative.headline;
      narrativeSummary.textContent = narrative.summary;
      narrativeBand.textContent = narrative.bandExplanation;
      narrativeMethod.textContent = narrative.methodologyNote;
      disclaimerEl.textContent = narrative.disclaimer;
    } catch (err) {
      errorBox.hidden = false;
      errorBox.textContent = err.message;
    }
  }

  window.addEventListener('rc:lang', () => {
    renderNetworkFooter(footerRoot, cfg);
    renderProjection();
  });

  refSelect.addEventListener('change', renderProjection);
  dateInput.addEventListener('change', renderProjection);

  renderProjection();
}

initProjectionPage().catch((err) => {
  const errorBox = document.getElementById('proj-error');
  if (errorBox) {
    errorBox.hidden = false;
    errorBox.textContent = t('proj.loadError', { msg: err.message });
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
