import { useEffect, useRef, useState, useCallback } from 'react';

// Shared WebSocket connection for duel + pet messages.
// A singleton WS per page so both useLivePet and useDuel can share it.
// For simplicity, useDuel manages its own connection (the duel pages don't need live pet state).

export function useDuel(matchId) {
  const [duelState, setDuelState] = useState(null);
  const [events, setEvents] = useState([]);
  const [result, setResult] = useState(null);
  const [connected, setConnected] = useState(false);
  const ws = useRef(null);

  const sendMsg = useCallback((msg) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ v: 1, ...msg }));
    }
  }, []);

  const pickMove = useCallback((move) => {
    sendMsg({ type: 'duel:move', matchId, move });
  }, [matchId, sendMsg]);

  useEffect(() => {
    if (!matchId) return;

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const sock = new WebSocket(`${proto}//${window.location.host}/ws`);
    ws.current = sock;

    sock.onopen = () => {
      setConnected(true);
    };

    sock.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }

      if (msg.type === 'duel:state') {
        setDuelState(msg.state);
        if (msg.events?.length) setEvents(prev => [...prev, ...msg.events]);
      }
      if (msg.type === 'duel:starting') {
        // Server will push duel:state right after, nothing extra needed.
      }
      if (msg.type === 'duel:end') {
        setResult(msg.result);
        if (msg.state) setDuelState(msg.state);
      }
    };

    sock.onclose = () => setConnected(false);
    sock.onerror = () => setConnected(false);

    return () => {
      try { sock.close(); } catch {}
    };
  }, [matchId]);

  return { duelState, events, result, connected, pickMove, sendMsg };
}
