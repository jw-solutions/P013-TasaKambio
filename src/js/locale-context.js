/**
 * Adaptacion regional y de idioma (geo/locale-aware) 100 % en cliente, sin PII ni tracking.
 * Prioridad:
 *   1. Parametros URL (?from=&to=)
 *   2. Preferencia explicita guardada en localStorage (rc_user_pair_v1)
 *   3. Idioma activo (rc.ui_lang / jw_lang / navigator.language) y zona horaria Intl
 */

import { MAX_INPUT_BYTES_UTF8, utf8ByteLength } from './dom-safe.js';

export const USER_PAIR_STORAGE_KEY = 'rc_user_pair_v1';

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

  // 2) Preferencia explicita del usuario en localStorage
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

  // 3) Preset inteligente por region / idioma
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
