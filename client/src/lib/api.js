// Tiny fetch wrapper. Always sends the session cookie.
// API_BASE lets the client run on a different origin than the server
// (e.g. Vercel frontend + Render backend): set VITE_API_URL to the server
// origin at build time. Empty = same-origin (local dev / single-service deploy).
export const API_BASE = import.meta.env.VITE_API_URL || '';

export function wsUrl() {
  if (API_BASE) {
    try {
      const u = new URL(API_BASE);
      const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${proto}//${u.host}/ws`;
    } catch { /* fall through to same-origin */ }
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

async function call(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  get: (path) => call(path),
  post: (path, body) => call(path, { method: 'POST', body: JSON.stringify(body) }),
  put: (path, body) => call(path, { method: 'PUT', body: JSON.stringify(body) })
};
