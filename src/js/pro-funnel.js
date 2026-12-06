/**
 * Orquestador del embudo Freemium -> Pro (Plan Basico $0 vs Plan Pro 30d/90d/365d + Trial 7d)
 * y modal <dialog id="rc-pro-dialog"> con degradacion elegante offline.
 */

import {
  fetchSessionEntitlement,
  startTrial7d,
  createPassCheckout,
  updateNavUserBadge
} from './api-client.js';
import { bindDialog, openDialog, copyToClipboard } from './modal-dialog.js';
import { t } from './i18n.js';

export function initProFunnel(cfg, { getSummaryText = null } = {}) {
  const dialog = document.getElementById('rc-pro-dialog');
  const statusEl = document.getElementById('rc-pro-status');
  const trialBtn = document.getElementById('rc-start-trial-btn');
  const checkoutBtn = document.getElementById('rc-pass-checkout-btn');
  const copyBtn = document.getElementById('rc-pro-copy-summary-btn');
  const passButtons = Array.from(document.querySelectorAll('[data-pass-choice]'));

  let selectedPass = '30d';
  let currentEntitlement = null;
  let lastStatusKey = 'pro.statusOfflineHint';
  let lastStatusVars = {};

  function setDialogStatus(key, vars = {}) {
    lastStatusKey = key;
    lastStatusVars = vars;
    if (statusEl) {
      statusEl.textContent = t(key, vars);
    }
  }

  function selectPass(passId) {
    selectedPass = passId;
    for (const btn of passButtons) {
      const active = btn.getAttribute('data-pass-choice') === passId;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-selected', active);
    }
  }

  if (dialog) {
    bindDialog(dialog);
  }

  for (const trigger of document.querySelectorAll('[data-open-pro-dialog]')) {
    trigger.addEventListener('click', () => {
      const presetPass = trigger.getAttribute('data-pass-preset');
      if (presetPass) selectPass(presetPass);
      if (dialog) openDialog(dialog, trigger);
    });
  }

  for (const btn of passButtons) {
    btn.addEventListener('click', () => {
      const choice = btn.getAttribute('data-pass-choice');
      if (choice) selectPass(choice);
    });
  }

  selectPass('30d');

  if (trialBtn) {
    trialBtn.addEventListener('click', async () => {
      setDialogStatus('pro.statusConnecting');
      const res = await startTrial7d(cfg);
      if (res.ok) {
        currentEntitlement = res.entitlement;
        updateNavUserBadge(currentEntitlement, t);
        setDialogStatus('pro.statusTrialActive');
      } else if (res.authRequired) {
        setDialogStatus('pro.statusAuthRequired');
      } else {
        setDialogStatus('pro.statusOfflineFallback');
      }
    });
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', async () => {
      setDialogStatus('pro.statusConnecting');
      const res = await createPassCheckout(cfg, selectedPass);
      if (res.ok && res.checkoutUrl) {
        setDialogStatus('pro.statusCheckoutReady', { pass: selectedPass });
      } else if (res.authRequired) {
        setDialogStatus('pro.statusAuthRequired');
      } else {
        setDialogStatus('pro.statusOfflineFallback');
      }
    });
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const summary = typeof getSummaryText === 'function'
        ? getSummaryText(selectedPass)
        : `RateCents · Plan Pro (${selectedPass})`;
      await copyToClipboard(summary, statusEl, t('pro.copyOk'), t('pro.copyFail'));
    });
  }

  window.addEventListener('rc:entitlement', (ev) => {
    currentEntitlement = ev.detail || null;
    updateNavUserBadge(currentEntitlement, t);
  });

  window.addEventListener('rc:lang', () => {
    updateNavUserBadge(currentEntitlement, t);
    if (statusEl && lastStatusKey) {
      statusEl.textContent = t(lastStatusKey, lastStatusVars);
    }
  });

  fetchSessionEntitlement(cfg).then((ent) => {
    currentEntitlement = ent;
    updateNavUserBadge(ent, t);
    if (ent.active && ent.tier === 'pro') {
      setDialogStatus('pro.statusActivePlan');
    } else {
      setDialogStatus('pro.statusOfflineHint');
    }
  });
}
