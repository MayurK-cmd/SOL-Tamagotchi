import { ema } from './marketStats.js';

// In-memory latest + smoothed market metrics per token, fed by the fetch jobs.
// Shape per token: { latest: {...}, smoothed: {...}, updatedAt }
const store = new Map();

export function updateToken(tokenId, latest) {
  const entry = store.get(tokenId) || { latest: {}, smoothed: {}, updatedAt: 0 };
  const smoothed = { ...entry.smoothed };
  for (const [k, v] of Object.entries(latest)) {
    if (typeof v === 'number' && !Number.isNaN(v)) {
      smoothed[k] = ema(v, entry.smoothed[k]);
    }
  }
  store.set(tokenId, { latest: { ...entry.latest, ...latest }, smoothed, updatedAt: Date.now() });
}

export function getToken(tokenId) {
  return store.get(tokenId) || { latest: {}, smoothed: {}, updatedAt: 0 };
}

export function trackedIds() {
  return [...store.keys()];
}

export function clear() {
  store.clear();
}
