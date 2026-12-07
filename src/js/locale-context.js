/**
 * Adaptacion regional y de idioma (geo/locale-aware) 100 % en cliente, sin PII ni tracking.
 * Prioridad:
 *   1. Parametros URL (?from=&to=)
 *   2. Acceso rapido anclado en localStorage (rc_pinned_shortcut_v1)
 *   3. Preferencia explicita guardada en localStorage (rc_user_pair_v1)
 *   4. Idioma activo (rc.ui_lang / jw_lang / navigator.language) y zona horaria Intl
 */

import { MAX_INPUT_BYTES_UTF8, utf8ByteLength } from './dom-safe.js';

export const USER_PAIR_STORAGE_KEY = 'rc_user_pair_v1';
export const PINNED_SHORTCUT_STORAGE_KEY = 'rc_pinned_shortcut_v1';
export const VALID_VE_REFS = Object.freeze(new Set(['bcv', 'p2p', 'avg']));

const SAFE_AMOUNT_RE = /^\d{1,12}([.,]\d{1,6})?$/;

const TZ_REGION_MAP = Object.freeze({
  'america/caracas': 'VE',
  'america/bogota': 'CO',
  'america/santiago': 'CL',
  'america/punta_arenas': 'CL',
  'pacific/easter': 'CL',
  'america/lima': 'PE',
  'america/sao_paulo': 'BR',
  'america/recife': 'BR',
  'america/fortaleza': 'BR',
  'america/manaus': 'BR',
  'america/bahia': 'BR',
  'america/belem': 'BR'
});

function normalizeShortcutAmount(raw) {
  const text = String(raw ?? '').trim();
  if (!text || text.length > 24 || !SAFE_AMOUNT_RE.test(text)) return '100';
  return text;
}

export function readPinnedShortcut(
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  validCodes = null,
  validVeRefs = VALID_VE_REFS
) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PINNED_SHORTCUT_STORAGE_KEY);
    if (!raw || utf8ByteLength(raw) > MAX_INPUT_BYTES_UTF8) return null;
    const parsed = JSON.parse(raw);
    const from = String(parsed?.from || '').trim().toUpperCase();
    const to = String(parsed?.to || '').trim().toUpperCase();
    if (!from || !to) return null;
    if (validCodes && (!validCodes.has(from) || !validCodes.has(to))) return null;
    const rawRef = String(parsed?.veRef || 'bcv').trim().toLowerCase();
    const veRef = validVeRefs && validVeRefs.has(rawRef) ? rawRef : 'bcv';
    const amount = normalizeShortcutAmount(parsed?.amount);
    return { from, to, veRef, amount };
  } catch {
    return null;
  }
}

export function savePinnedShortcut(
  { from, to, veRef = 'bcv', amount = '100' } = {},
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  validVeRefs = VALID_VE_REFS
) {
  if (!storage || !from || !to) return null;
  try {
    const cleanFrom = String(from).trim().toUpperCase();
    const cleanTo = String(to).trim().toUpperCase();
    const rawRef = String(veRef || 'bcv').trim().toLowerCase();
    const cleanRef = validVeRefs && validVeRefs.has(rawRef) ? rawRef : 'bcv';
    const cleanAmount = normalizeShortcutAmount(amount);
    const record = { from: cleanFrom, to: cleanTo, veRef: cleanRef, amount: cleanAmount };
    const payload = JSON.stringify(record);
    if (utf8ByteLength(payload) > MAX_INPUT_BYTES_UTF8) return null;
    storage.setItem(PINNED_SHORTCUT_STORAGE_KEY, payload);
    return record;
  } catch {
    return null;
  }
}

export function clearPinnedShortcut(
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage) return false;
  try {
    storage.removeItem(PINNED_SHORTCUT_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function isMatchingPinnedShortcut(pinned, current) {
  if (!pinned || !current) return false;
  const fromA = String(pinned.from || '').toUpperCase();
  const toA = String(pinned.to || '').toUpperCase();
  const fromB = String(current.from || '').toUpperCase();
  const toB = String(current.to || '').toUpperCase();
  if (fromA !== fromB || toA !== toB) return false;
  if (fromA === 'VES' || toA === 'VES') {
    return String(pinned.veRef || 'bcv').toLowerCase() === String(current.veRef || 'bcv').toLowerCase();
  }
  return true;
}

export function readUserPairPreference(
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  validCodes = null
) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(USER_PAIR_STORAGE_KEY);
    if (!raw || utf8ByteLength(raw) > MAX_INPUT_BYTES_UTF8) return null;
    const parsed = JSON.parse(raw);
    const from = String(parsed?.from || '').trim().toUpperCase();
    const to = String(parsed?.to || '').trim().toUpperCase();
    if (!from || !to) return null;
    if (validCodes && (!validCodes.has(from) || !validCodes.has(to))) return null;
    return { from, to };
  } catch {
    return null;
  }
}

export function saveUserPairPreference(
  from,
  to,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  if (!storage || !from || !to) return false;
  try {
    const payload = JSON.stringify({
      from: String(from).trim().toUpperCase(),
      to: String(to).trim().toUpperCase()
    });
    if (utf8ByteLength(payload) > MAX_INPUT_BYTES_UTF8) return false;
    storage.setItem(USER_PAIR_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function detectRegionalContext({
  lang = '',
  timeZone = typeof Intl !== 'undefined' ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : '',
  navigatorLanguage = typeof navigator !== 'undefined' ? (navigator.language || '') : ''
} = {}) {
  const tzKey = String(timeZone || '').trim().toLowerCase();
  if (TZ_REGION_MAP[tzKey]) {
    return TZ_REGION_MAP[tzKey];
  }

  const navNorm = String(navigatorLanguage || '').trim().replace(/_/g, '-').toLowerCase();
  if (navNorm === 'es-ve') return 'VE';
  if (navNorm === 'es-co') return 'CO';
  if (navNorm === 'es-cl') return 'CL';
  if (navNorm === 'es-pe') return 'PE';
  if (navNorm.startsWith('pt-br')) return 'BR';

  const langNorm = String(lang || '').trim().replace(/_/g, '-').toLowerCase();
  if (langNorm === 'pt-br') return 'BR';

  return 'INTL';
}

export function shouldShowVeStrip(fromCode, toCode, region = 'INTL') {
  const from = String(fromCode || '').toUpperCase();
  const to = String(toCode || '').toUpperCase();
  if (from === 'VES' || to === 'VES') return true;
  return region === 'VE' && !from && !to;
}

export function resolveInitialPair({
  search = typeof location !== 'undefined' ? location.search : '',
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  lang = 'es',
  timeZone = typeof Intl !== 'undefined' ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : '',
  navigatorLanguage = typeof navigator !== 'undefined' ? (navigator.language || '') : '',
  validCodes = new Set(['VES', 'USD', 'EUR', 'COP', 'CLP', 'PEN']),
  fallbackFrom = 'USD',
  fallbackTo = 'VES'
} = {}) {
  const region = detectRegionalContext({ lang, timeZone, navigatorLanguage });

  // 1) Parametros URL (?from=&to=)
  try {
    const params = new URLSearchParams(search);
    const qFrom = (params.get('from') || '').trim().toUpperCase();
    const qTo = (params.get('to') || '').trim().toUpperCase();
    if (qFrom && validCodes.has(qFrom) && qTo && validCodes.has(qTo)) {
      return {
        from: qFrom,
        to: qTo,
        region,
        source: 'url',
        showVeStrip: qFrom === 'VES' || qTo === 'VES'
      };
    }
  } catch {
    /* ignore */
  }

  // 2) Acceso rapido anclado explicitamente en localStorage (rc_pinned_shortcut_v1)
  const pinned = readPinnedShortcut(storage, validCodes);
  if (pinned) {
    return {
      from: pinned.from,
      to: pinned.to,
      veRef: pinned.veRef,
      amount: pinned.amount,
      region,
      source: 'pinned',
      showVeStrip: pinned.from === 'VES' || pinned.to === 'VES'
    };
  }

  // 3) Preferencia explicita del usuario en localStorage (ultimo par usado)
  const saved = readUserPairPreference(storage, validCodes);
  if (saved) {
    return {
      from: saved.from,
      to: saved.to,
      region,
      source: 'storage',
      showVeStrip: saved.from === 'VES' || saved.to === 'VES'
    };
  }

  // 4) Preset inteligente por region / idioma
  const presets = {
    VE: ['USD', 'VES'],
    CO: ['COP', 'USD'],
    CL: ['CLP', 'USD'],
    PE: ['PEN', 'USD'],
    BR: validCodes.has('BRL') ? ['BRL', 'USD'] : ['USD', 'EUR'],
    INTL: ['USD', 'EUR']
  };
  const [presetFrom, presetTo] = presets[region] || [fallbackFrom, fallbackTo];
  const from = validCodes.has(presetFrom) ? presetFrom : fallbackFrom;
  const to = validCodes.has(presetTo) ? presetTo : fallbackTo;

  return {
    from,
    to,
    region,
    source: 'region',
    showVeStrip: region === 'VE' || from === 'VES' || to === 'VES'
  };
}
