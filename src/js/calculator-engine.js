/**
 * Motor determinista de conversion bidireccional multi-pais/moneda.
 * Base Venezuela (VES + USD con referencias BCV / P2P / Promedio) + EUR, COP, CLP, PEN.
 * Escalable por configuracion: agregar un pais solo requiere anadirlo en site.config.json.
 */

import { MAX_INPUT_BYTES_UTF8, utf8ByteLength } from './dom-safe.js';

const MAX_SAFE_AMOUNT = 1e15;

/**
 * Parsea montos en formato es-VE o internacional (soporta coma decimal y punto de miles).
 * Rechaza explicitamente entradas > 16 KB UTF-8, montos negativos o fuera de rango seguro IEEE 754.
 */
export function parseAmount(raw) {
  const rawStr = String(raw ?? '').trim();
  if (!rawStr || utf8ByteLength(rawStr) > MAX_INPUT_BYTES_UTF8 || rawStr.includes('-')) return null;

  let cleaned = rawStr.replace(/\s+/g, '').replace(/[^0-9,.]/g, '');
  if (!cleaned) return null;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    cleaned = cleaned.replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '');
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 && num <= MAX_SAFE_AMOUNT ? num : null;
}

/**
 * Construye el mapa de tasas normalizadas por 1 USD a partir de las referencias activas.
 * Para VES se utiliza la referencia seleccionada de Venezuela (bcv | p2p | avg).
 */
export function buildUsdBaseTable(currencies, liveUsdRates = {}, veRates = {}, veReference = 'bcv') {
  const table = {};
  for (const c of currencies) {
    if (!c || c.enabled === false) continue;
    const code = c.code;
    if (code === 'USD') {
      table.USD = 1;
      continue;
    }
    if (code === 'VES') {
      const refVal = Number(veRates?.[veReference]?.value);
      table.VES = Number.isFinite(refVal) && refVal > 0 ? refVal : Number(c.usdFallbackRate);
      continue;
    }
    const liveVal = Number(liveUsdRates?.[code]);
    table[code] = Number.isFinite(liveVal) && liveVal > 0 ? liveVal : Number(c.usdFallbackRate);
  }
  return table;
}

/**
 * Convierte un monto entre cualquier par de monedas activas de forma bidireccional.
 */
export function convertCurrency({ amount, from, to, usdBaseTable }) {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('El monto debe ser un numero finito >= 0.');
  }
  const fromRate = Number(usdBaseTable?.[from]);
  const toRate = Number(usdBaseTable?.[to]);
  if (!Number.isFinite(fromRate) || fromRate <= 0) {
    throw new Error(`Moneda origen no disponible: ${from}`);
  }
  if (!Number.isFinite(toRate) || toRate <= 0) {
    throw new Error(`Moneda destino no disponible: ${to}`);
  }

  const effectiveRate = toRate / fromRate;
  const inverseRate = fromRate / toRate;
  const converted = amount * effectiveRate;

  return {
    amount,
    from,
    to,
    effectiveRate,
    inverseRate,
    converted
  };
}

export function formatMoney(value, decimals = 2, locale = 'es-VE') {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(value);
}
