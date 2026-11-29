/**
 * Gestor ligero de cache en cliente con TTL, stale-while-revalidate y throttling.
 * Evita consultas redundantes a APIs externas y protege los recursos del VPS.
 */

export class CacheManager {
  constructor({
    prefix = 'p013_tk_cache_v1',
    storage = null,
    nowFn = () => Date.now()
  } = {}) {
    this.prefix = String(prefix);
    this.memory = new Map();
    this.nowFn = nowFn;
    this.storage = storage || (typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null);
  }

  _key(name) {
    return `${this.prefix}:${name}`;
  }

  read(name, { ttlMs, staleWhileRevalidateMs = 0 } = {}) {
    const fullKey = this._key(name);
    let record = this.memory.get(fullKey) || null;

    if (!record && this.storage) {
      try {
        const raw = this.storage.getItem(fullKey);
        if (raw) {
          record = JSON.parse(raw);
          this.memory.set(fullKey, record);
        }
      } catch {
        record = null;
      }
    }

    if (!record || typeof record.savedAt !== 'number') {
      return { hit: false, fresh: false, stale: false, value: null, ageMs: Infinity };
    }

    const ageMs = Math.max(0, this.nowFn() - record.savedAt);
    const fresh = typeof ttlMs === 'number' ? ageMs <= ttlMs : true;
    const stale = !fresh && staleWhileRevalidateMs > 0 && ageMs <= staleWhileRevalidateMs;

    if (!fresh && !stale) {
      return { hit: false, fresh: false, stale: false, value: null, ageMs };
    }

    return { hit: true, fresh, stale, value: record.value, ageMs, savedAt: record.savedAt };
  }

  write(name, value) {
    const fullKey = this._key(name);
    const record = { savedAt: this.nowFn(), value };
    this.memory.set(fullKey, record);
    if (this.storage) {
      try {
        this.storage.setItem(fullKey, JSON.stringify(record));
      } catch {
        // Cuota llena o modo privado: la cache en memoria sigue operando.
      }
    }
    return record;
  }

  canRefresh(name, minRefreshIntervalMs) {
    const fullKey = this._key(name);
    const record = this.memory.get(fullKey);
    if (!record || typeof record.savedAt !== 'number') return true;
    return (this.nowFn() - record.savedAt) >= minRefreshIntervalMs;
  }

  clear(name) {
    const fullKey = this._key(name);
    this.memory.delete(fullKey);
    if (this.storage) {
      try {
        this.storage.removeItem(fullKey);
      } catch {
        // noop
      }
    }
  }
}
