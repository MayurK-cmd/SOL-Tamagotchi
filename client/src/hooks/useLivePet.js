import { useEffect, useRef, useState } from 'react';

// Live pet state over the WebSocket (5s push). Falls back to HTTP polling
// if the socket can't connect. Returns { pet, connected, refresh }.
export function useLivePet(petId, initialPet) {
  const [pet, setPet] = useState(initialPet || null);
  const [connected, setConnected] = useState(false);
  const [away, setAway] = useState(null);
  const pollTimer = useRef(null);

  async function refresh() {
    try {
      const res = await fetch(`/api/pets/${petId}`, { credentials: 'include' });
      const data = await res.json();
      if (data.pet) setPet(data.pet);
      if (data.away) setAway(data.away);
    } catch {
      // keep last known state
    }
  }

  useEffect(() => {
    if (!petId) return;
    refresh();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);

    ws.onopen = () => {
      setConnected(true);
      ws.send(JSON.stringify({ type: 'sub', petId }));
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'state' && msg.pet) setPet(msg.pet);
      } catch {
        // ignore malformed frames
      }
    };
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    // Poll fallback (also keeps lastSeenAt fresh while the tab is open).
    pollTimer.current = setInterval(refresh, 15000);

    return () => {
      clearInterval(pollTimer.current);
      try { ws.close(); } catch { /* already closed */ }
    };
  }, [petId]);

  return { pet, connected, away, refresh, setPet };
}
