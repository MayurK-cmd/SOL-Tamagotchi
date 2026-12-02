// Tiny TTL cache. get/set/remove and an entry count.
// Usage: cache.set(key, value, ttlMs); cache.get(key);
const store = new Map();

function now() {
  return Date.now();
}

export const cache = {
  get(key) {
    const entry = store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now()) {
      store.delete(key);
      return undefined;
    }
    return entry.value;
  },
  set(key, value, ttlMs) {
    store.set(key, { value, expiresAt: now() + ttlMs });
  },
  remove(key) {
    store.delete(key);
  },
  clear() {
    store.clear();
  },
  size() {
    // Prune expired first so the count is honest.
    for (const [key, entry] of store) {
      if (entry.expiresAt <= now()) store.delete(key);
    }
    return store.size;
  }
};
