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

  useEffect(() => { reload(); }, [reload]);

  return { me, loading, reload };
}
