import { useEffect, useRef } from 'react';
import { api } from '../lib/api.js';

// Requests push permission and registers a subscription after the first hatch.
// Called once per session once the player has a living pet.
export function usePush(petExists) {
  const asked = useRef(false);

  useEffect(() => {
    if (!petExists || asked.current) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    asked.current = true;

    (async () => {
      try {
        const { key } = await api.get('/api/push/vapid-public').catch(() => ({}));
        if (!key) return; // push not configured on server

        const reg = await navigator.serviceWorker.register('/sw.js');
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return;

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key)
        });
        await api.post('/api/push/subscribe', { subscription: sub.toJSON() });
      } catch (err) {
        // Push is optional; never block the game on it.
        console.warn('Push setup failed:', err.message);
      }
    })();
  }, [petExists]);
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}
