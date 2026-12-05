import { useEffect, useState, useCallback } from 'react';
import { api } from '../lib/api.js';

// Session state: { wallet, pet } from /api/me, or null when signed out.
export function useSession() {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      setMe(await api.get('/api/me'));
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // Clear the server cookie first, then the local session. Awaiting matters: a new
  // wallet's sign-in must not race with (and be wiped by) this logout.
  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout', {}); } catch { /* cookie may already be gone */ }
    setMe(null);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { me, loading, reload, logout };
}
