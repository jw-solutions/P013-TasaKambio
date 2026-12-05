/**
 * Helpers centralizados de DOM seguro, sanitizacion de entradas UTF-8 (<= 16 KB)
 * y almacenamiento local seguro para RateCents.
 * Construccion estricta via createElement / createElementNS / textContent.
 */

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const MAX_INPUT_BYTES_UTF8 = 16384;

const utf8Encoder = new TextEncoder();

export function utf8ByteLength(value) {
  return utf8Encoder.encode(String(value ?? '')).length;
}

export function cleanInput(raw, { maxBytes = MAX_INPUT_BYTES_UTF8, rejectOverflow = false } = {}) {
  const normalized = String(raw ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  if (utf8ByteLength(normalized) <= maxBytes) {
    return normalized;
  }
  if (rejectOverflow) {
    return null;
  }
  let acc = '';
  let bytes = 0;
  for (const ch of normalized) {
    const chBytes = utf8Encoder.encode(ch).length;
    if (bytes + chBytes > maxBytes) break;
    acc += ch;
    bytes += chBytes;
  }
  return acc;
}

export function el(tag, className = '', text = undefined) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function svgEl(tag, attrs = {}, text = undefined) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val !== undefined && val !== null) {
      node.setAttribute(key, String(val));
    }
  }
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function loadStoredSet(key, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !key) return new Set();
  try {
    const raw = storage.getItem(key);
    if (!raw || utf8ByteLength(raw) > MAX_INPUT_BYTES_UTF8) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item) => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function saveStoredSet(key, values, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || !key) return false;
  try {
    const list = Array.from(values instanceof Set ? values : new Set(values || []))
      .filter((item) => typeof item === 'string');
    const serialized = JSON.stringify(list);
    if (utf8ByteLength(serialized) > MAX_INPUT_BYTES_UTF8) return false;
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}
