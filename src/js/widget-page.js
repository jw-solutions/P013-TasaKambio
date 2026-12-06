/**
 * Controlador ligero del widget embebible (/widget.html).
 * Acepta parametros URL (?from=USD&to=VES&amount=100), cero innerHTML y cero estilos inline.
 */

import { loadBrowserSiteConfig, getActiveCurrencies } from '../config/site-config.js';
import { RatesService } from './rates-service.js';
import { parseAmount, buildUsdBaseTable, convertCurrency, formatMoney } from './calculator-engine.js';
import { el, cleanInput } from './dom-safe.js';

async function initWidget() {
  const amountInput = document.getElementById('w-amount');
  const fromSelect = document.getElementById('w-from');
  const toSelect = document.getElementById('w-to');
  const veRefSelect = document.getElementById('w-ve-ref');
  const swapBtn = document.getElementById('w-swap');
  const statusEl = document.getElementById('w-status');
  const resultMain = document.getElementById('w-result-main');
  const resultRate = document.getElementById('w-result-rate');

  const cfg = await loadBrowserSiteConfig('./site.config.json');
  const currencies = getActiveCurrencies(cfg);
  const validCodes = new Set(currencies.map((c) => c.code));

  for (const cur of currencies) {
    const label = `${cur.code} · ${cur.symbol}`;
    const o1 = el('option', '', label);
    o1.value = cur.code;
    const o2 = el('option', '', label);
    o2.value = cur.code;
    fromSelect.append(o1);
    toSelect.append(o2);
  }

  for (const ref of cfg.markets.veReferences) {
    if (ref.currency !== 'USD') continue;
    const opt = el('option', '', ref.label);
    opt.value = ref.id;
    veRefSelect.append(opt);
  }

  const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const qFrom = cleanInput(params?.get('from') || '', { rejectOverflow: true })?.toUpperCase();
  const qTo = cleanInput(params?.get('to') || '', { rejectOverflow: true })?.toUpperCase();
  const qAmtRaw = cleanInput(params?.get('amount') || '', { rejectOverflow: true });
  const qAmt = qAmtRaw ? parseAmount(qAmtRaw) : null;

  fromSelect.value = qFrom && validCodes.has(qFrom) ? qFrom : (cfg.markets.defaultFrom || 'USD');
  toSelect.value = qTo && validCodes.has(qTo) ? qTo : (cfg.markets.defaultTo || 'VES');
  veRefSelect.value = cfg.markets.defaultVeReference || 'bcv';
  if (qAmt !== null && qAmt >= 0) {
    amountInput.value = String(qAmt);
  }

  const service = new RatesService(cfg);
  const snapshot = await service.getSnapshot();
  statusEl.dataset.state = snapshot.sourceState === 'live' ? 'live' : 'fallback';
  statusEl.textContent = snapshot.sourceState === 'live' ? 'En vivo' : 'Referencia';

  function render() {
    const safeRaw = cleanInput(amountInput.value, { rejectOverflow: true });
    const amt = safeRaw === null ? null : parseAmount(safeRaw);
    if (amt === null) {
      resultMain.textContent = 'Monto inválido';
      resultRate.textContent = '—';
      return;
    }
    const table = buildUsdBaseTable(currencies, snapshot.usdRates, snapshot.veRates, veRefSelect.value);
    const conv = convertCurrency({
      amount: amt,
      from: fromSelect.value,
      to: toSelect.value,
      usdBaseTable: table
    });
    resultMain.textContent = `${formatMoney(conv.converted, 2, 'es-VE')} ${conv.to}`;
    resultRate.textContent = `1 ${conv.from} = ${formatMoney(conv.effectiveRate, 4, 'es-VE')} ${conv.to}`;
  }

  amountInput.addEventListener('input', render);
  fromSelect.addEventListener('change', render);
  toSelect.addEventListener('change', render);
  veRefSelect.addEventListener('change', render);
  swapBtn.addEventListener('click', () => {
    const prev = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = prev;
    render();
  });

  render();
}

initWidget().catch(() => {
  const statusEl = document.getElementById('w-status');
  if (statusEl) {
    statusEl.dataset.state = 'error';
    statusEl.textContent = 'Sin datos';
  }
});
