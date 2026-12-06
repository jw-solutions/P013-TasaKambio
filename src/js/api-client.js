/**
 * Cliente API central resiliente para RateCents (https://api.jw-solutions.com).
 * - Contrato real alineado con api.jw-solutions.com (/api/payments/channels, /api/auth/*, /api/csrf,
 *   /api/me, /api/subscriptions/trial, /api/payments/orders, /api/payments/orders/{code}/report).
 * - Todos los payloads respetan extra="forbid".
 * - Envia siempre credentials: 'include' (cookie HttpOnly) y X-CSRF-Token solo en memoria.
 * - Timeout corto (<= 6s) y degradacion elegante a modo local offline (rc_plan_state_v1).
 */

import { MAX_INPUT_BYTES_UTF8, utf8ByteLength, cleanInput } from './dom-safe.js';

export const DEFAULT_PLAN_STORAGE_KEY = 'rc_plan_state_v1';
export const VALID_PASSES = Object.freeze(['30d', '90d', '365d']);
export const PASS_TO_PLAN_ID = Object.freeze({
  '30d': 'pro_30d',
  '90d': 'pro_90d',
  '365d': 'pro_365d'
});
export const PLAN_ID_TO_PASS = Object.freeze({
  pro_30d: '30d',
  pro_90d: '90d',
  pro_365d: '365d'
});
export const VALID_CHANNELS = Object.freeze(['binance_p2p', 'paypal_checkout', 'crypto_gateway']);

export const DEFAULT_CATALOG = Object.freeze({
  plans: Object.freeze({
    pro_30d: Object.freeze({ id: 'pro_30d', days: 30, amount_usd: '12.00', currency: 'USD' }),
    pro_90d: Object.freeze({ id: 'pro_90d', days: 90, amount_usd: '30.00', currency: 'USD' }),
    pro_365d: Object.freeze({ id: 'pro_365d', days: 365, amount_usd: '99.00', currency: 'USD' })
  }),
  channels: Object.freeze({
    binance_p2p: Object.freeze({ enabled: true }),
    paypal_checkout: Object.freeze({ enabled: true }),
    crypto_gateway: Object.freeze({ enabled: false })
  })
});

const MAX_API_TIMEOUT_MS = 6000;
const TXID_RE = /^[A-Za-z0-9_-]{6,80}$/;
const ORDER_CODE_RE = /^[A-Za-z0-9_-]{4,32}$/;

let csrfTokenInMemory = null;

export function hasCsrfTokenInMemory() {
  return typeof csrfTokenInMemory === 'string' && csrfTokenInMemory.length > 0;
}

export function resetCsrfTokenInMemory() {
  csrfTokenInMemory = null;
}

export function resolveApiBaseUrl(cfg) {
  const raw = String(cfg?.api?.baseUrl || '').trim();
  return raw.replace(/\/+$/, '');
}

export function normalizePlanId(passOrPlanId) {
  const raw = String(passOrPlanId || '').trim();
  if (PASS_TO_PLAN_ID[raw]) return PASS_TO_PLAN_ID[raw];
  if (PLAN_ID_TO_PASS[raw]) return raw;
  return null;
}

export function safeHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

export async function computeDeviceFingerprint() {
  const parts = [
    typeof navigator !== 'undefined' ? navigator.userAgent || '' : '',
    typeof navigator !== 'undefined' ? navigator.language || '' : '',
    typeof screen !== 'undefined' ? `${screen.width || 0}x${screen.height || 0}` : '0x0',
    typeof Intl !== 'undefined' ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : ''
  ].join('|');
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    /* fallback determinista */
  }
  return parts.slice(0, 64) || 'unknown';
}

function getStorageKey(cfg) {
  return String(cfg?.api?.planStorageKey || DEFAULT_PLAN_STORAGE_KEY);
}

function getTimeoutMs(cfg) {
  const configured = Number(cfg?.api?.timeoutMs);
  if (!Number.isFinite(configured) || configured <= 0) return 5500;
  return Math.min(configured, MAX_API_TIMEOUT_MS);
}

export function defaultGuestEntitlement() {
  return {
    tier: 'free',
    planType: 'basic',
    active: false,
    authenticated: false,
    email: '',
    mode: 'local',
    expiresAt: null
  };
}

export function readLocalEntitlement(
  storageKey = DEFAULT_PLAN_STORAGE_KEY,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage) return defaultGuestEntitlement();
  try {
    const raw = storage.getItem(storageKey);
    if (!raw || utf8ByteLength(raw) > MAX_INPUT_BYTES_UTF8) return defaultGuestEntitlement();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultGuestEntitlement();
    return {
      tier: parsed.tier === 'pro' ? 'pro' : 'free',
      planType: typeof parsed.planType === 'string' ? parsed.planType : 'basic',
      active: Boolean(parsed.active),
      authenticated: Boolean(parsed.authenticated),
      email: typeof parsed.email === 'string' ? parsed.email.slice(0, 254) : '',
      mode: parsed.mode === 'cloud' ? 'cloud' : 'local',
      expiresAt: typeof parsed.expiresAt === 'string' ? parsed.expiresAt : null
    };
  } catch {
    return defaultGuestEntitlement();
  }
}

export function writeLocalEntitlement(
  state,
  storageKey = DEFAULT_PLAN_STORAGE_KEY,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || !state || typeof state !== 'object') return false;
  try {
    const safeState = {
      tier: state.tier === 'pro' ? 'pro' : 'free',
      planType: typeof state.planType === 'string' ? state.planType : 'basic',
      active: Boolean(state.active),
      authenticated: Boolean(state.authenticated),
      email: typeof state.email === 'string' ? state.email.slice(0, 254) : '',
      mode: state.mode === 'cloud' ? 'cloud' : 'local',
      expiresAt: typeof state.expiresAt === 'string' ? state.expiresAt : null
    };
    const serialized = JSON.stringify(safeState);
    if (utf8ByteLength(serialized) > MAX_INPUT_BYTES_UTF8) return false;
    storage.setItem(storageKey, serialized);
    return true;
  } catch {
    return false;
  }
}

function dispatchEntitlementEvent(detail) {
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('rc:entitlement', { detail }));
  }
}

function captureCsrf(res, payload) {
  const headerCsrf = res?.headers?.get?.('x-csrf-token');
  if (headerCsrf) {
    csrfTokenInMemory = String(headerCsrf);
  }
  const bodyToken = payload?.csrf_token || payload?.csrfToken;
  if (typeof bodyToken === 'string' && bodyToken) {
    csrfTokenInMemory = bodyToken;
  }
}

async function apiFetchJson(url, {
  method = 'GET',
  body = null,
  timeoutMs = 5500,
  fetchFn = typeof fetch !== 'undefined' ? fetch : null,
  includeCsrf = false,
  includeCredentials = true
} = {}) {
  if (!fetchFn) {
    throw new Error('fetch no disponible');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, MAX_API_TIMEOUT_MS));
  const headers = { Accept: 'application/json' };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (includeCsrf && csrfTokenInMemory) {
    headers['X-CSRF-Token'] = csrfTokenInMemory;
  }
  try {
    const opts = {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: controller.signal
    };
    if (includeCredentials) {
      opts.credentials = 'include';
    }
    const res = await fetchFn(url, opts);
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    captureCsrf(res, payload);
    return { ok: res.ok, status: res.status, payload };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCsrfToken(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  if (!baseUrl || !fetchFn) return null;
  try {
    const { ok, payload } = await apiFetchJson(`${baseUrl}/api/csrf`, {
      method: 'GET',
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: false,
      includeCredentials: true
    });
    if (ok && typeof payload?.csrf_token === 'string' && payload.csrf_token) {
      csrfTokenInMemory = payload.csrf_token;
      return csrfTokenInMemory;
    }
  } catch {
    /* modo offline */
  }
  return csrfTokenInMemory;
}

async function fetchWithCsrfRetry(cfg, url, { method = 'POST', body = null, fetchFn } = {}) {
  if (!csrfTokenInMemory) {
    await fetchCsrfToken(cfg, { fetchFn });
  }
  let res = await apiFetchJson(url, {
    method,
    body,
    timeoutMs: getTimeoutMs(cfg),
    fetchFn,
    includeCsrf: true,
    includeCredentials: true
  });
  if (res.status === 403) {
    csrfTokenInMemory = null;
    await fetchCsrfToken(cfg, { fetchFn });
    if (csrfTokenInMemory) {
      res = await apiFetchJson(url, {
        method,
        body,
        timeoutMs: getTimeoutMs(cfg),
        fetchFn,
        includeCsrf: true,
        includeCredentials: true
      });
    }
  }
  return res;
}

export async function fetchPaymentChannels(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  if (!baseUrl || !fetchFn) {
    return { ok: false, live: false, ...DEFAULT_CATALOG };
  }
  try {
    const { ok, payload } = await apiFetchJson(`${baseUrl}/api/payments/channels`, {
      method: 'GET',
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: false,
      includeCredentials: false
    });
    if (!ok || !payload || typeof payload !== 'object') {
      return { ok: false, live: false, ...DEFAULT_CATALOG };
    }
    const plans = {
      pro_30d: payload.plans?.pro_30d || DEFAULT_CATALOG.plans.pro_30d,
      pro_90d: payload.plans?.pro_90d || DEFAULT_CATALOG.plans.pro_90d,
      pro_365d: payload.plans?.pro_365d || DEFAULT_CATALOG.plans.pro_365d
    };
    const channels = {
      binance_p2p: payload.channels?.binance_p2p || DEFAULT_CATALOG.channels.binance_p2p,
      paypal_checkout: payload.channels?.paypal_checkout || DEFAULT_CATALOG.channels.paypal_checkout,
      crypto_gateway: payload.channels?.crypto_gateway || DEFAULT_CATALOG.channels.crypto_gateway
    };
    return { ok: true, live: true, plans, channels };
  } catch {
    return { ok: false, live: false, ...DEFAULT_CATALOG };
  }
}

export async function fetchSessionEntitlement(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);

  if (!baseUrl || !fetchFn) {
    const localState = readLocalEntitlement(storageKey, storage);
    dispatchEntitlementEvent(localState);
    return localState;
  }

  try {
    const { ok, status, payload } = await apiFetchJson(`${baseUrl}/api/me`, {
      method: 'GET',
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: true,
      includeCredentials: true
    });
    if (!ok || !payload || typeof payload !== 'object') {
      const degraded = {
        ...readLocalEntitlement(storageKey, storage),
        authenticated: false,
        mode: 'local',
        httpStatus: status
      };
      dispatchEntitlementEvent(degraded);
      return degraded;
    }

    const active = Boolean(payload.pro_active || payload.plan === 'pro');
    const planType = payload.trial_auto_activated
      ? 'trial_7d'
      : (typeof payload.plan_id === 'string' && payload.plan_id !== 'free' ? payload.plan_id : (active ? 'pro' : 'basic'));
    const state = {
      tier: active ? 'pro' : 'free',
      planType,
      active,
      authenticated: true,
      email: typeof payload.email === 'string' ? payload.email : '',
      mode: 'cloud',
      expiresAt: typeof payload.expires_at === 'string' ? payload.expires_at : null
    };
    writeLocalEntitlement(state, storageKey, storage);
    dispatchEntitlementEvent(state);
    return state;
  } catch {
    const fallback = {
      ...readLocalEntitlement(storageKey, storage),
      authenticated: false,
      mode: 'local'
    };
    dispatchEntitlementEvent(fallback);
    return fallback;
  }
}

export async function registerAccount(
  cfg,
  { email, password, deviceFingerprint = null } = {},
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);
  const cleanEmail = (cleanInput(email, { maxBytes: 254 }) || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }
  try {
    const fp = deviceFingerprint || await computeDeviceFingerprint();
    const { ok, status, payload } = await apiFetchJson(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      body: { email: cleanEmail, password: cleanPassword, device_fingerprint: fp },
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: false,
      includeCredentials: true
    });
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 || status === 0,
        exists: status === 409,
        rateLimited: status === 429,
        status,
        entitlement: readLocalEntitlement(storageKey, storage)
      };
    }
    const active = Boolean(payload?.trial_auto_activated || payload?.plan === 'pro');
    const state = {
      tier: active ? 'pro' : 'free',
      planType: payload?.trial_auto_activated ? 'trial_7d' : (payload?.plan_id || 'basic'),
      active,
      authenticated: true,
      email: cleanEmail,
      mode: 'cloud',
      expiresAt: typeof payload?.trial_expires_at === 'string' ? payload.trial_expires_at : null
    };
    writeLocalEntitlement(state, storageKey, storage);
    dispatchEntitlementEvent(state);
    return { ok: true, offline: false, trialAutoActivated: Boolean(payload?.trial_auto_activated), entitlement: state };
  } catch {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }
}

export async function loginAccount(
  cfg,
  { email, password } = {},
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);
  const cleanEmail = (cleanInput(email, { maxBytes: 254 }) || '').trim().toLowerCase();
  const cleanPassword = String(password || '');
  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }
  try {
    const { ok, status } = await apiFetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: { email: cleanEmail, password: cleanPassword },
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: false,
      includeCredentials: true
    });
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 || status === 0,
        invalidCredentials: status === 401,
        rateLimited: status === 429,
        status,
        entitlement: readLocalEntitlement(storageKey, storage)
      };
    }
    const entitlement = await fetchSessionEntitlement(cfg, { fetchFn, storage });
    return { ok: true, offline: false, entitlement };
  } catch {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }
}

export async function logoutAccount(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);
  if (baseUrl && fetchFn) {
    try {
      await fetchWithCsrfRetry(cfg, `${baseUrl}/api/auth/logout`, {
        method: 'POST',
        body: {},
        fetchFn
      });
    } catch {
      /* degradacion elegante */
    }
  }
  resetCsrfTokenInMemory();
  const guest = defaultGuestEntitlement();
  writeLocalEntitlement(guest, storageKey, storage);
  dispatchEntitlementEvent(guest);
  return { ok: true, entitlement: guest };
}

export async function startTrial7d(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null, deviceFingerprint = null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);

  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }

  try {
    const fp = deviceFingerprint || await computeDeviceFingerprint();
    const { ok, status, payload } = await fetchWithCsrfRetry(cfg, `${baseUrl}/api/subscriptions/trial`, {
      method: 'POST',
      body: { device_fingerprint: fp },
      fetchFn
    });
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 || status === 0,
        authRequired: status === 401 || status === 403,
        alreadyUsed: status === 409,
        status,
        entitlement: readLocalEntitlement(storageKey, storage)
      };
    }
    const prev = readLocalEntitlement(storageKey, storage);
    const state = {
      tier: 'pro',
      planType: typeof payload?.plan_id === 'string' ? payload.plan_id : 'trial_7d',
      active: true,
      authenticated: true,
      email: prev.email || '',
      mode: 'cloud',
      expiresAt: typeof payload?.expires_at === 'string' ? payload.expires_at : null
    };
    writeLocalEntitlement(state, storageKey, storage);
    dispatchEntitlementEvent(state);
    return { ok: true, offline: false, entitlement: state };
  } catch {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }
}

export async function createPassCheckout(
  cfg,
  passOrPlanId,
  { channel = 'binance_p2p', fetchFn = typeof fetch !== 'undefined' ? fetch : null } = {}
) {
  const planId = normalizePlanId(passOrPlanId);
  if (!planId) {
    throw new Error(`Pase no valido: ${passOrPlanId}`);
  }
  if (!VALID_CHANNELS.includes(channel)) {
    throw new Error(`Canal no valido: ${channel}`);
  }
  const passId = PLAN_ID_TO_PASS[planId];
  const baseUrl = resolveApiBaseUrl(cfg);

  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true, pass: passId, planId, channel };
  }

  try {
    const { ok, status, payload } = await fetchWithCsrfRetry(cfg, `${baseUrl}/api/payments/orders`, {
      method: 'POST',
      body: { plan_id: planId, channel },
      fetchFn
    });
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 && status !== 503,
        unavailable: status === 503,
        authRequired: status === 401 || status === 403,
        status,
        pass: passId,
        planId,
        channel
      };
    }
    return {
      ok: true,
      offline: false,
      pass: passId,
      planId,
      channel,
      order: payload,
      checkoutUrl: safeHttpsUrl(payload?.checkout_url)
    };
  } catch {
    return { ok: false, offline: true, pass: passId, planId, channel };
  }
}

export async function getOrderStatus(
  cfg,
  orderCode,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null } = {}
) {
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  if (!ORDER_CODE_RE.test(cleanCode)) {
    throw new Error('Codigo de orden invalido');
  }
  const baseUrl = resolveApiBaseUrl(cfg);
  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true };
  }
  try {
    const { ok, status, payload } = await fetchWithCsrfRetry(
      cfg,
      `${baseUrl}/api/payments/orders/${encodeURIComponent(cleanCode)}`,
      { method: 'GET', body: null, fetchFn }
    );
    if (!ok) {
      return { ok: false, offline: status >= 500 || status === 0, authRequired: status === 401 || status === 403, status };
    }
    return {
      ok: true,
      offline: false,
      order: payload,
      paid: String(payload?.status || '').toUpperCase() === 'PAID'
    };
  } catch {
    return { ok: false, offline: true };
  }
}

export async function reportOrderTxid(
  cfg,
  orderCode,
  txid,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null } = {}
) {
  const cleanCode = String(orderCode || '').trim().toUpperCase();
  const cleanTx = (cleanInput(txid, { maxBytes: 128 }) || '').trim();
  if (!ORDER_CODE_RE.test(cleanCode)) {
    throw new Error('Codigo de orden invalido');
  }
  if (!TXID_RE.test(cleanTx)) {
    return { ok: false, invalidTxid: true };
  }
  const baseUrl = resolveApiBaseUrl(cfg);
  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true };
  }
  try {
    const { ok, status, payload } = await fetchWithCsrfRetry(
      cfg,
      `${baseUrl}/api/payments/orders/${encodeURIComponent(cleanCode)}/report`,
      { method: 'POST', body: { txid: cleanTx }, fetchFn }
    );
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 || status === 0,
        authRequired: status === 401 || status === 403,
        expired: status === 410,
        status
      };
    }
    return {
      ok: true,
      offline: false,
      status: payload?.status || 'CANDIDATE',
      activated: Boolean(payload?.activated)
    };
  } catch {
    return { ok: false, offline: true };
  }
}

export function updateNavUserBadge(entitlement, translate = (k) => k) {
  if (typeof document === 'undefined') return;
  const badges = document.querySelectorAll('.nav-user-badge');
  for (const badge of badges) {
    if (entitlement && entitlement.active && entitlement.tier === 'pro') {
      const label = entitlement.planType === 'trial_7d'
        ? translate('plans.badgeTrial')
        : translate('plans.badgePro');
      badge.textContent = label;
      badge.setAttribute('title', label);
    } else if (entitlement && entitlement.authenticated && entitlement.email) {
      badge.textContent = entitlement.email;
      badge.setAttribute('title', entitlement.email);
    } else {
      badge.textContent = '';
      badge.removeAttribute('title');
    }
  }
}
