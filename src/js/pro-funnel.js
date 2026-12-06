/**
 * Orquestador del embudo Freemium -> Pro (Plan Basico $0 vs Plan Pro 30d/90d/365d + Trial 7d)
 * conectado al contrato real de https://api.jw-solutions.com (/api/payments/channels, /api/auth/*,
 * /api/subscriptions/trial, /api/payments/orders) con degradacion elegante offline.
 * 0 innerHTML, 0 estilos inline.
 */

import {
  DEFAULT_CATALOG,
  PASS_TO_PLAN_ID,
  fetchPaymentChannels,
  fetchSessionEntitlement,
  registerAccount,
  loginAccount,
  logoutAccount,
  startTrial7d,
  createPassCheckout,
  getOrderStatus,
  reportOrderTxid,
  safeHttpsUrl,
  updateNavUserBadge
} from './api-client.js';
import { bindDialog, openDialog, copyToClipboard } from './modal-dialog.js';
import { el, clearNode } from './dom-safe.js';
import { t } from './i18n.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const boundDialogs = new WeakSet();

export function initProFunnel(cfg, { getSummaryText = null } = {}) {
  const dialog = document.getElementById('rc-pro-dialog');
  if (dialog && boundDialogs.has(dialog)) {
    return;
  }
  if (dialog) {
    boundDialogs.add(dialog);
  }

  const statusEl = document.getElementById('rc-pro-status');
  const trialBtn = document.getElementById('rc-start-trial-btn');
  const checkoutBtn = document.getElementById('rc-pass-checkout-btn');
  const copyBtn = document.getElementById('rc-pro-copy-summary-btn');
  const passButtons = Array.from(document.querySelectorAll('[data-pass-choice]'));
  const channelButtons = Array.from(document.querySelectorAll('[data-pay-channel]'));
  const authBox = document.getElementById('rc-auth-box');
  const authForm = document.getElementById('rc-auth-form');
  const authEmail = document.getElementById('rc-auth-email');
  const authPass = document.getElementById('rc-auth-password');
  const authSubmitBtn = document.getElementById('rc-auth-submit');
  const authTabs = Array.from(document.querySelectorAll('[data-auth-tab]'));
  const sessionBar = document.getElementById('rc-session-bar');
  const sessionEmailEl = document.getElementById('rc-session-email');
  const logoutBtn = document.getElementById('rc-logout-btn');
  const orderBox = document.getElementById('rc-order-box');
  const orderCodeEl = document.getElementById('rc-order-code');
  const orderStatusEl = document.getElementById('rc-order-status');
  const orderAmountEl = document.getElementById('rc-order-amount');
  const orderExtraEl = document.getElementById('rc-order-extra');
  const orderLinkEl = document.getElementById('rc-order-checkout-link');
  const verifyOrderBtn = document.getElementById('rc-verify-order-btn');
  const txidForm = document.getElementById('rc-txid-form');
  const txidInput = document.getElementById('rc-txid-input');

  let selectedPass = '30d';
  let selectedChannel = 'binance_p2p';
  let authMode = 'login';
  let catalog = { plans: DEFAULT_CATALOG.plans, channels: DEFAULT_CATALOG.channels };
  let currentEntitlement = null;
  let activeOrder = null;
  let lastStatusKey = 'pro.statusOfflineHint';
  let lastStatusVars = {};

  function setDialogStatus(key, vars = {}) {
    lastStatusKey = key;
    lastStatusVars = vars;
    if (statusEl) {
      statusEl.textContent = t(key, vars);
    }
  }

  function getPlanPrice(passId) {
    const planId = PASS_TO_PLAN_ID[passId] || 'pro_30d';
    return catalog.plans?.[planId]?.amount_usd || DEFAULT_CATALOG.plans[planId]?.amount_usd || '12.00';
  }

  function renderCatalogPricesAndChannels() {
    for (const node of document.querySelectorAll('[data-plan-price]')) {
      const passId = node.getAttribute('data-plan-price');
      if (!passId) continue;
      node.textContent = `$${getPlanPrice(passId)} USD`;
    }
    for (const btn of passButtons) {
      const passId = btn.getAttribute('data-pass-choice');
      if (!passId) continue;
      const key = passId === '30d' ? 'pro.pass30d' : (passId === '90d' ? 'pro.pass90d' : 'pro.pass365d');
      btn.textContent = `${t(key)} · $${getPlanPrice(passId)}`;
    }
    const cryptoBtn = channelButtons.find((b) => b.getAttribute('data-pay-channel') === 'crypto_gateway');
    if (cryptoBtn) {
      const enabled = Boolean(catalog.channels?.crypto_gateway?.enabled);
      cryptoBtn.hidden = !enabled;
      if (!enabled && selectedChannel === 'crypto_gateway') {
        selectChannel('binance_p2p');
      }
    }
    const cryptoBadge = document.querySelector('[data-channel-badge="crypto_gateway"]');
    if (cryptoBadge) {
      cryptoBadge.hidden = !Boolean(catalog.channels?.crypto_gateway?.enabled);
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

  function selectChannel(channelId) {
    selectedChannel = channelId;
    for (const btn of channelButtons) {
      const active = btn.getAttribute('data-pay-channel') === channelId;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.classList.toggle('is-selected', active);
    }
  }

  function setAuthMode(nextMode) {
    authMode = nextMode === 'register' ? 'register' : 'login';
    for (const tab of authTabs) {
      const active = tab.getAttribute('data-auth-tab') === authMode;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.classList.toggle('is-selected', active);
    }
    if (authPass) {
      authPass.autocomplete = authMode === 'register' ? 'new-password' : 'current-password';
    }
    if (authSubmitBtn) {
      authSubmitBtn.textContent = t(authMode === 'register' ? 'pro.authSubmitRegister' : 'pro.authSubmitLogin');
    }
  }

  function syncAuthUI() {
    const isAuth = Boolean(currentEntitlement?.authenticated);
    if (authBox) authBox.hidden = isAuth;
    if (sessionBar) sessionBar.hidden = !isAuth;
    if (sessionEmailEl) {
      sessionEmailEl.textContent = isAuth
        ? (currentEntitlement.email || t('pro.sessionActiveLabel'))
        : '';
    }
  }

  function renderOrderBox() {
    if (!orderBox) return;
    if (!activeOrder || !activeOrder.order_code) {
      orderBox.hidden = true;
      return;
    }
    orderBox.hidden = false;
    if (orderCodeEl) orderCodeEl.textContent = activeOrder.order_code;
    if (orderStatusEl) orderStatusEl.textContent = String(activeOrder.status || 'PENDING').toUpperCase();
    if (orderAmountEl) {
      const amt = activeOrder.pricing?.total_amount || activeOrder.amount_usd || getPlanPrice(selectedPass);
      const cur = activeOrder.pricing?.currency || activeOrder.currency || 'USD';
      orderAmountEl.textContent = `$${amt} ${cur}`;
    }
    if (orderExtraEl) {
      clearNode(orderExtraEl);
      if (activeOrder.channel === 'binance_p2p' && activeOrder.binance_uid) {
        orderExtraEl.append(
          el('span', '', `${t('pro.binanceUidLabel')}: ${activeOrder.binance_uid}${activeOrder.holder_name ? ` · ${activeOrder.holder_name}` : ''}`)
        );
      } else if (activeOrder.channel === 'paypal_checkout') {
        orderExtraEl.append(el('span', '', t('pro.paypalHint')));
      }
    }
    if (orderLinkEl) {
      const safeUrl = safeHttpsUrl(activeOrder.checkout_url);
      if (safeUrl) {
        orderLinkEl.href = safeUrl;
        orderLinkEl.hidden = false;
      } else {
        orderLinkEl.removeAttribute('href');
        orderLinkEl.hidden = true;
      }
    }
    if (txidForm) {
      txidForm.hidden = activeOrder.channel !== 'binance_p2p' || String(activeOrder.status).toUpperCase() === 'PAID';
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

  for (const btn of channelButtons) {
    btn.addEventListener('click', () => {
      const ch = btn.getAttribute('data-pay-channel');
      if (ch) selectChannel(ch);
    });
  }

  for (const tab of authTabs) {
    tab.addEventListener('click', () => {
      setAuthMode(tab.getAttribute('data-auth-tab'));
    });
  }

  if (authForm) {
    authForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const emailVal = String(authEmail?.value || '').trim().toLowerCase();
      const passVal = String(authPass?.value || '');
      if (!EMAIL_RE.test(emailVal) || passVal.length < (authMode === 'register' ? 10 : 1)) {
        setDialogStatus('pro.authInvalid');
        return;
      }
      setDialogStatus('pro.statusConnecting');
      const res = authMode === 'register'
        ? await registerAccount(cfg, { email: emailVal, password: passVal })
        : await loginAccount(cfg, { email: emailVal, password: passVal });
      if (res.ok) {
        currentEntitlement = res.entitlement;
        updateNavUserBadge(currentEntitlement, t);
        syncAuthUI();
        if (authPass) authPass.value = '';
        setDialogStatus(res.trialAutoActivated ? 'pro.statusTrialActive' : 'pro.authSuccess');
      } else if (res.exists) {
        setDialogStatus('pro.authExists');
      } else if (res.invalidCredentials) {
        setDialogStatus('pro.authInvalidCreds');
      } else {
        setDialogStatus('pro.statusOfflineFallback');
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      const res = await logoutAccount(cfg);
      currentEntitlement = res.entitlement;
      activeOrder = null;
      renderOrderBox();
      syncAuthUI();
      updateNavUserBadge(currentEntitlement, t);
      setDialogStatus('pro.statusOfflineHint');
    });
  }

  if (trialBtn) {
    trialBtn.addEventListener('click', async () => {
      if (!currentEntitlement?.authenticated) {
        setDialogStatus('pro.statusAuthRequired');
        authEmail?.focus();
        return;
      }
      setDialogStatus('pro.statusConnecting');
      const res = await startTrial7d(cfg);
      if (res.ok) {
        currentEntitlement = res.entitlement;
        updateNavUserBadge(currentEntitlement, t);
        setDialogStatus('pro.statusTrialActive');
      } else if (res.alreadyUsed) {
        setDialogStatus('pro.statusTrialUsed');
      } else if (res.authRequired) {
        setDialogStatus('pro.statusAuthRequired');
      } else {
        setDialogStatus('pro.statusOfflineFallback');
      }
    });
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', async () => {
      if (!currentEntitlement?.authenticated) {
        setDialogStatus('pro.statusAuthRequired');
        authEmail?.focus();
        return;
      }
      setDialogStatus('pro.statusConnecting');
      const res = await createPassCheckout(cfg, selectedPass, { channel: selectedChannel });
      if (res.ok && res.order) {
        activeOrder = res.order;
        renderOrderBox();
        setDialogStatus('pro.statusCheckoutReady', { pass: selectedPass });
      } else if (res.unavailable) {
        setDialogStatus('pro.statusChannelUnavailable');
      } else if (res.authRequired) {
        setDialogStatus('pro.statusAuthRequired');
      } else {
        setDialogStatus('pro.statusOfflineFallback');
      }
    });
  }

  if (verifyOrderBtn) {
    verifyOrderBtn.addEventListener('click', async () => {
      if (!activeOrder?.order_code) return;
      setDialogStatus('pro.statusConnecting');
      const res = await getOrderStatus(cfg, activeOrder.order_code);
      if (res.ok && res.order) {
        activeOrder = res.order;
        renderOrderBox();
        if (res.paid) {
          currentEntitlement = await fetchSessionEntitlement(cfg);
          updateNavUserBadge(currentEntitlement, t);
          setDialogStatus('pro.statusOrderPaid');
        } else {
          setDialogStatus('pro.statusOrderPending');
        }
      } else if (res.authRequired) {
        setDialogStatus('pro.statusAuthRequired');
      } else {
        setDialogStatus('pro.statusOfflineFallback');
      }
    });
  }

  if (txidForm) {
    txidForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!activeOrder?.order_code) return;
      const txVal = String(txidInput?.value || '').trim();
      setDialogStatus('pro.statusConnecting');
      const res = await reportOrderTxid(cfg, activeOrder.order_code, txVal);
      if (res.invalidTxid) {
        setDialogStatus('pro.txidInvalid');
      } else if (res.ok) {
        if (txidInput) txidInput.value = '';
        if (res.activated) {
          currentEntitlement = await fetchSessionEntitlement(cfg);
          updateNavUserBadge(currentEntitlement, t);
          setDialogStatus('pro.statusOrderPaid');
        } else {
          setDialogStatus('pro.txidReported');
        }
      } else if (res.expired) {
        setDialogStatus('pro.orderExpired');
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

  selectPass('30d');
  selectChannel('binance_p2p');
  setAuthMode('login');
  renderCatalogPricesAndChannels();

  window.addEventListener('rc:entitlement', (ev) => {
    currentEntitlement = ev.detail || null;
    updateNavUserBadge(currentEntitlement, t);
    syncAuthUI();
  });

  window.addEventListener('rc:lang', () => {
    updateNavUserBadge(currentEntitlement, t);
    setAuthMode(authMode);
    renderCatalogPricesAndChannels();
    renderOrderBox();
    if (statusEl && lastStatusKey) {
      statusEl.textContent = t(lastStatusKey, lastStatusVars);
    }
  });

  fetchPaymentChannels(cfg).then((cat) => {
    catalog = cat;
    renderCatalogPricesAndChannels();
  });

  fetchSessionEntitlement(cfg).then((ent) => {
    currentEntitlement = ent;
    updateNavUserBadge(ent, t);
    syncAuthUI();
    if (ent.active && ent.tier === 'pro') {
      setDialogStatus('pro.statusActivePlan');
    } else {
      setDialogStatus('pro.statusOfflineHint');
    }
  });
}
