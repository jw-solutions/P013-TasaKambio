/**
 * Cliente API central resiliente para RateCents (https://api.jw-solutions.com).
 * - Envia siempre credentials: 'include' (cookies HttpOnly).
 * - Token CSRF almacenado estrictamente en memoria (variable privada del modulo).
 * - Timeout corto (<= 6s) y degradacion elegante a modo local offline (rc_plan_state_v1).
 */

import { MAX_INPUT_BYTES_UTF8, utf8ByteLength } from './dom-safe.js';

export const DEFAULT_PLAN_STORAGE_KEY = 'rc_plan_state_v1';
export const VALID_PASSES = Object.freeze(['30d', '90d', '365d']);
const MAX_API_TIMEOUT_MS = 6000;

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

async function apiFetchJson(url, {
  method = 'GET',
  body = null,
  timeoutMs = 5500,
  fetchFn = typeof fetch !== 'undefined' ? fetch : null,
  includeCsrf = false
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
    const res = await fetchFn(url, {
      method,
      credentials: 'include',
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    const headerCsrf = res.headers?.get?.('x-csrf-token');
    if (headerCsrf) {
      csrfTokenInMemory = String(headerCsrf);
    }
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (payload && typeof payload.csrfToken === 'string' && payload.csrfToken) {
      csrfTokenInMemory = payload.csrfToken;
    }
    return { ok: res.ok, status: res.status, payload };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchSessionEntitlement(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);
  const product = encodeURIComponent(cfg?.api?.productSlug || 'ratecents');

  if (!baseUrl || !fetchFn) {
    const localState = readLocalEntitlement(storageKey, storage);
    dispatchEntitlementEvent(localState);
    return localState;
  }

  try {
    const { ok, status, payload } = await apiFetchJson(
      `${baseUrl}/v1/session/entitlement?product=${product}`,
      { method: 'GET', timeoutMs: getTimeoutMs(cfg), fetchFn }
    );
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

    const active = Boolean(payload.active && payload.tier === 'pro');
    const state = {
      tier: active ? 'pro' : 'free',
      planType: typeof payload.planType === 'string' ? payload.planType : (active ? 'pro' : 'basic'),
      active,
      authenticated: Boolean(payload.authenticated ?? true),
      mode: 'cloud',
      expiresAt: typeof payload.expiresAt === 'string' ? payload.expiresAt : null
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

export async function startTrial7d(
  cfg,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null, storage = typeof localStorage !== 'undefined' ? localStorage : null } = {}
) {
  const baseUrl = resolveApiBaseUrl(cfg);
  const storageKey = getStorageKey(cfg);
  const product = cfg?.api?.productSlug || 'ratecents';
  const days = Number(cfg?.api?.trialDays) || 7;

  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true, entitlement: readLocalEntitlement(storageKey, storage) };
  }

  try {
    const { ok, status, payload } = await apiFetchJson(`${baseUrl}/v1/entitlements/trial`, {
      method: 'POST',
      body: { product, days },
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: true
    });
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 || status === 0,
        authRequired: status === 401 || status === 403,
        status,
        entitlement: readLocalEntitlement(storageKey, storage)
      };
    }
    const state = {
      tier: 'pro',
      planType: 'trial_7d',
      active: true,
      authenticated: true,
      mode: 'cloud',
      expiresAt: typeof payload?.expiresAt === 'string' ? payload.expiresAt : null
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
  passId,
  { fetchFn = typeof fetch !== 'undefined' ? fetch : null } = {}
) {
  if (!VALID_PASSES.includes(passId)) {
    throw new Error(`Pase no valido: ${passId}`);
  }
  const baseUrl = resolveApiBaseUrl(cfg);
  const product = cfg?.api?.productSlug || 'ratecents';

  if (!baseUrl || !fetchFn) {
    return { ok: false, offline: true, pass: passId };
  }

  try {
    const { ok, status, payload } = await apiFetchJson(`${baseUrl}/v1/billing/passes/checkout`, {
      method: 'POST',
      body: { product, pass: passId },
      timeoutMs: getTimeoutMs(cfg),
      fetchFn,
      includeCsrf: true
    });
    if (!ok) {
      return {
        ok: false,
        offline: status >= 500 || status === 0,
        authRequired: status === 401 || status === 403,
        status,
        pass: passId
      };
    }
    return {
      ok: true,
      offline: false,
      pass: passId,
      checkoutUrl: typeof payload?.checkoutUrl === 'string' ? payload.checkoutUrl : null
    };
  } catch {
    return { ok: false, offline: true, pass: passId };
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
    } else {
      badge.textContent = '';
      badge.removeAttribute('title');
    }
  }
}
