import { useState } from 'react';
import { api } from '../lib/api.js';
import TokenLogo from './TokenLogo.jsx';

// Slot picker (GAME_LOGIC section 1): three named slots - CORE, NEEDS, SPECIAL.
// The player picks which token goes where. Stablecoins are rejected by the server.
const SLOTS = [
  { key: 'core', title: 'CORE', hint: 'Identity. Drives HP, attack and mood.' },
  { key: 'needs', title: 'NEEDS', hint: 'How fast needs drain, how well tasks work.' },
  { key: 'special', title: 'SPECIAL', hint: 'Powers the special move in battle.' }
];

export default function SlotPicker({ pet, onSave }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [picking, setPicking] = useState(null); // slot being filled
  const [slots, setSlots] = useState({
    core: pet.slots?.core || null,
    needs: pet.slots?.needs || null,
    special: pet.slots?.special || null
  });
  const [notice, setNotice] = useState(null);
  const [warnings, setWarnings] = useState({});
  const [busy, setBusy] = useState(false);

  async function search(e) {
    e.preventDefault();
    if (q.trim().length < 2) return setNotice({ kind: 'info', text: 'Type at least 2 letters.' });
    setSearching(true);
    setNotice(null);
    try {
      const { coins } = await api.get(`/api/tokens/search?q=${encodeURIComponent(q.trim())}`);
      setResults(coins.slice(0, 8));
      setSearched(true);
    } catch (err) {
      setNotice({ kind: 'error', text: `Search failed: ${err.message}` });
    } finally {
      setSearching(false);
    }
  }

  function choose(slotKey) {
    setPicking(slotKey);
  }

  function pickToken(coin) {
    if (!picking) return;
    setSlots({ ...slots, [picking]: { id: coin.id, symbol: coin.symbol, chain: 'solana', address: '', thumb: coin.thumb || coin.large || '' } });
    setPicking(null);
    setResults([]);
    setSearched(false);
    setNotice(null);
  }

  function clearSlot(key) {
    setSlots({ ...slots, [key]: null });
  }

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.put(`/api/pets/${pet.id}/tokens`, { slots });
      setWarnings(res.warnings || {});
      setNotice({ kind: 'ok', text: 'Slots saved!' });
      onSave?.();
    } catch (err) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="slot-grid">
        {SLOTS.map(({ key, title, hint }) => {
          const token = slots[key];
          return (
            <div key={key} className={`slot-card${picking === key ? ' slot-card--picking' : ''}`}>
              <div className="slot-card__title pixel-font">{title}</div>
              <p className="slot-card__hint">{hint}</p>
              {token ? (
                <div className="slot-card__token">
                  <TokenLogo src={token.thumb} symbol={token.symbol || token.id} />
                  <span>{(token.symbol || token.id).toUpperCase()}</span>
                  <button type="button" className="food-card__remove" onClick={() => clearSlot(key)} aria-label={`Clear ${title}`}>×</button>
                </div>
              ) : (
                <button type="button" className="btn btn--small" onClick={() => choose(key)}>
                  {picking === key ? 'Pick a token below…' : 'Choose token'}
                </button>
              )}
              {warnings[key] && <p className="notice notice--warn">{warnings[key].join('. ')}</p>}
            </div>
          );
        })}
      </div>

      {picking && (
        <form onSubmit={search} className="search-row" style={{ marginTop: 12 }}>
          <input
            className="input"
            placeholder={`Find a token for the ${picking.toUpperCase()} slot…`}
            value={q}
            onChange={e => setQ(e.target.value)}
          />
          <button className="btn" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
        </form>
      )}

      {searched && results.length === 0 && (
        <p className="panel__hint" style={{ marginTop: 10 }}>No tokens found for “{q}”.</p>
      )}

      {results.length > 0 && (
        <ul className="result-list" style={{ marginTop: 10 }}>
          {results.map(c => (
            <li key={c.id} className="result-row">
              <div className="result-row__name">
                <TokenLogo src={c.thumb || c.large} symbol={c.symbol} size={24} />
                <span>{c.name} ({c.symbol?.toUpperCase?.() || c.symbol})</span>
              </div>
              <button type="button" className="btn btn--small" onClick={() => pickToken(c)}>Put in {picking?.toUpperCase()}</button>
            </li>
          ))}
        </ul>
      )}

      {notice && <p className={`notice notice--${notice.kind}`} style={{ marginTop: 10 }}>{notice.text}</p>}

      <button type="button" className="btn btn--toy" onClick={save} disabled={busy} style={{ marginTop: 12 }}>
        {busy ? 'Saving…' : 'Save slots'}
      </button>
    </div>
  );
}
