import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.js';

// Background chiptune loop. Browsers block autoplay, so music starts on the player's
// first click/key press, and the on/off choice is remembered.
// Track: "Flowerbed Fields [Loop]" by Zane Little, CC0 (see README credits).
const SRC = `${import.meta.env.BASE_URL}audio/flowerbed-fields.ogg`;
const KEY = 'cryptotama:music';
const VOLUME = 0.3;

function readPref() {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}

function SpeakerIcon({ on }) {
  return (
    <svg width="22" height="22" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <path fill="#293b36" d="M1 4h2l2-2h1v8H5L3 8H1z" />
      {on ? (
        <path fill="#293b36" d="M7 4h1v4H7zM9 3h1v6H9z" />
      ) : (
        <path fill="#c65b58" d="M7 4h1v1H7zm1 1h1v1H8zm1 1h1v1H9zm1 1h1v1h-1zM10 4h1v1h-1zM9 5h1v1H9zM8 6h1v1H8zM7 7h1v1H7z" />
      )}
    </svg>
  );
}

export default function MusicToggle({ me }) {
  const audioRef = useRef(null);
  const [enabled, setEnabled] = useState(readPref);
  const [playing, setPlaying] = useState(false);

  // When signed in, the wallet's saved choice wins over this browser's.
  const saved = me?.preferences?.musicEnabled;
  useEffect(() => {
    if (typeof saved !== 'boolean') return;
    setEnabled(saved);
    try { localStorage.setItem(KEY, saved ? 'on' : 'off'); } catch { /* storage unavailable */ }
  }, [saved]);

  // Create the element once.
  useEffect(() => {
    const a = new Audio(SRC);
    a.loop = true;
    a.volume = VOLUME;
    a.preload = 'auto';
    a.addEventListener('playing', () => setPlaying(true));
    a.addEventListener('pause', () => setPlaying(false));
    audioRef.current = a;
    return () => { a.pause(); audioRef.current = null; };
  }, []);

  // Play/pause according to the preference; if the browser blocks it, retry on first interaction.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!enabled) { a.pause(); return; }

    let cancelled = false;
    let unlockCleanup = () => {};
    const tryPlay = () => a.play().catch(() => { /* blocked until a user gesture */ });
    a.play().catch(() => {
      const unlock = () => {
        if (!cancelled) tryPlay();
        cleanup();
      };
      const cleanup = () => {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock);
      window.addEventListener('keydown', unlock);
      unlockCleanup = cleanup;
    });
    return () => { cancelled = true; unlockCleanup(); };
  }, [enabled]);

  // Be quiet while the tab is in the background.
  useEffect(() => {
    const onVis = () => {
      const a = audioRef.current;
      if (!a) return;
      if (document.hidden) a.pause();
      else if (enabled) a.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [enabled]);

  function toggle() {
    const next = !enabled;
    setEnabled(next);
    try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch { /* storage unavailable */ }
    if (me) api.put('/api/me/preferences', { musicEnabled: next }).catch(() => { /* kept locally */ });
  }

  const on = enabled;
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? 'Turn music off' : 'Turn music on'}
      title={on ? (playing ? 'Music on' : 'Music on (starts after your first click)') : 'Music off'}
    >
      <SpeakerIcon on={on} />
    </button>
  );
}
