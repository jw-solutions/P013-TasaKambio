/**
 * Controlador de la vista dedicada de Historial y Proyeccion a Fecha Futura X (proyeccion.html).
 * Separa estrictamente la capa matematica (projection-engine.js) de la narrativa (projection-narrative.js).
 * 0 innerHTML, 0 style inline, WCAG 2.2 AA.
 */

import { loadBrowserSiteConfig } from '../config/site-config.js';
import { RatesService, buildBaselineHistory } from './rates-service.js';
import { addDaysIso, projectToTargetDate } from './projection-engine.js';
import { buildDeterministicNarrative } from './projection-narrative.js';
import { formatMoney } from './calculator-engine.js';
import { renderTrendChart } from './svg-chart.js';
import { renderNetworkFooter } from './network-footer.js';
import { initGa4Consent } from './ga4-consent.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function initProjectionPage() {
  const refSelect = document.getElementById('proj-ve-ref');
  const dateInput = document.getElementById('proj-target-date');
  const errorBox = document.getElementById('proj-error');
  const chartBox = document.getElementById('proj-chart');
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

  for (const ref of cfg.markets.veReferences) {
    const opt = el('option', '', `${ref.label} (${ref.currency} → VES)`);
    opt.value = ref.id;
    refSelect.append(opt);
  }
  refSelect.value = cfg.markets.defaultVeReference || 'bcv';

  const todayIso = new Date().toISOString().slice(0, 10);
  const minDate = addDaysIso(todayIso, cfg.projection.minHorizonDays);
  const maxDate = addDaysIso(todayIso, cfg.projection.maxHorizonDays);
  const defaultDate = addDaysIso(todayIso, cfg.projection.defaultHorizonDays);

  dateInput.min = minDate;
  dateInput.max = maxDate;
  dateInput.value = defaultDate;

  function renderProjection() {
    errorBox.hidden = true;
    errorBox.textContent = '';

    const refId = refSelect.value;
    const refData = snapshot.veRates[refId] || snapshot.veRates.bcv;
    const history = buildBaselineHistory(refData.value, 30, todayIso);

    try {
      const result = projectToTargetDate({
        series: history,
        targetDate: dateInput.value,
        minHorizonDays: cfg.projection.minHorizonDays,
        maxHorizonDays: cfg.projection.maxHorizonDays,
        dampingFactor: cfg.projection.dampingFactor,
        volatilityMultiplier: cfg.projection.volatilityMultiplier
      });

      const narrative = buildDeterministicNarrative(result, {
        pairLabel: `${refData.currency} / VES (${refData.label})`,
        disclaimer: cfg.projection.disclaimer
      });

      renderTrendChart(chartBox, {
        history,
        projection: result,
        ariaLabel: `Serie historica y escenarios de proyeccion hacia ${result.targetDate}`
      });

      scenariosBox.textContent = '';
      const items = [
        { key: 'conservative', title: 'Escenario Conservador', val: result.scenarios.conservative, note: 'Banda inferior (-0.85σ)' },
        { key: 'base', title: 'Escenario Base', val: result.scenarios.base, note: `Tendencia amortiguada (${result.baseChangePct >= 0 ? '+' : ''}${result.baseChangePct}%)` },
        { key: 'optimistic', title: 'Escenario Superior', val: result.scenarios.optimistic, note: 'Banda superior (+0.85σ)' }
      ];
      for (const s of items) {
        const card = el('article', 'scenario-card');
        card.dataset.scenario = s.key;
        card.append(
          el('h3', 'scenario-card__title', s.title),
          el('p', 'scenario-card__value', `${formatMoney(s.val, 2)} VES`),
          el('p', 'scenario-card__note', s.note)
        );
        scenariosBox.append(card);
      }

      checkpointsBody.textContent = '';
      for (const cp of result.checkpoints) {
        const tr = el('tr');
        tr.append(
          el('td', '', cp.date),
          el('td', '', `+${cp.dayOffset} d`),
          el('td', '', `${formatMoney(cp.conservative, 2)} VES`),
          el('td', '', `${formatMoney(cp.base, 2)} VES`),
          el('td', '', `${formatMoney(cp.optimistic, 2)} VES`)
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

  refSelect.addEventListener('change', renderProjection);
  dateInput.addEventListener('change', renderProjection);

  renderProjection();
}

initProjectionPage().catch((err) => {
  const errorBox = document.getElementById('proj-error');
  if (errorBox) {
    errorBox.hidden = false;
    errorBox.textContent = `Error cargando proyeccion: ${err.message}`;
  }
});

initGa4Consent();
