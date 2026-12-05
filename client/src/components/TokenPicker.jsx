import { useState } from 'react';
import { api } from '../lib/api.js';
import TokenLogo from './TokenLogo.jsx';

const MAX = 3;

export default function TokenPicker({ pet, onSave }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [chosen, setChosen] = useState(pet.tokens || []);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null); // { kind: 'ok'|'error'|'info', text }

  const full = chosen.length >= MAX;

  async function search(e) {
    e.preventDefault();
    if (q.trim().length < 2) {
      setNotice({ kind: 'info', text: 'Type at least 2 letters to find food.' });
      return;
    }
    setSearching(true);
    setNotice(null);
    try {
      const { coins } = await api.get(`/api/tokens/search?q=${encodeURIComponent(q.trim())}`);
      setResults(coins.slice(0, 8));
      setSearched(true);
    } catch (err) {
      // Keep the chosen basket and previous results intact if search fails.
      setNotice({ kind: 'error', text: `Search failed: ${err.message}` });
    } finally {
      setSearching(false);
    }
  }

  function add(coin) {
    if (full) { setNotice({ kind: 'info', text: 'Your pet can only have 3 favorite foods.' }); return; }
    if (chosen.some(t => t.id === coin.id)) return;
    setChosen([...chosen, { id: coin.id, symbol: coin.symbol, chain: 'solana', address: '', thumb: coin.thumb || coin.large || '' }]);
    setNotice(null);
  }

  function remove(id) {
    setChosen(chosen.filter(t => t.id !== id));
    setNotice(null);
  }

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      await api.put(`/api/pets/${pet.id}/tokens`, { tokens: chosen });
      setNotice({ kind: 'ok', text: 'Food basket saved!' });
      onSave?.();
    } catch (err) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={search} className="search-row" role="search">
        <label className="sr-only" htmlFor="food-search">Find food for your pet</label>
        <input
          id="food-search"
          className="input"
          placeholder="Find food for your pet…"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
        <button className="btn" disabled={searching}>{searching ? 'Searching…' : 'Search'}</button>
      </form>

      {searched && results.length === 0 && (
        <p className="panel__hint" style={{ marginTop: 10 }}>No food found for “{q}”. Try another name.</p>
      )}

      {results.length > 0 && (
        <ul className="result-list">
          {results.map(c => {
            const already = chosen.some(t => t.id === c.id);
            return (
              <li key={c.id} className="result-row">
                <div className="result-row__name">
                  <TokenLogo src={c.thumb || c.large} symbol={c.symbol} size={24} />
                  <span>{c.name} ({c.symbol?.toUpperCase?.() || c.symbol})</span>
                </div>
                <button type="button" className="btn btn--small" onClick={() => add(c)} disabled={already || full}>
                  {already ? 'Added' : 'Add food'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p className="field__label" style={{ margin: '14px 0 8px' }}>Food basket {chosen.length}/{MAX}</p>
      <div className="food-grid">
        {chosen.map(t => (
          <div key={t.id} className="food-card">
            <div className="food-card__head">
              <TokenLogo src={t.thumb} symbol={t.symbol || t.id} />
              <span className="food-card__symbol">{t.symbol || t.id}</span>
            </div>
            <button type="button" className="food-card__remove" onClick={() => remove(t.id)} aria-label={`Remove ${t.symbol || t.id}`}>×</button>
          </div>
        ))}
        {Array.from({ length: MAX - chosen.length }, (_, i) => (
          <div key={`empty${i}`} className="food-slot--empty">EMPTY SLOT</div>
        ))}
      </div>
      {full && <p className="panel__hint" style={{ marginTop: 8, marginBottom: 0 }}>Your pet can only have 3 favorite foods.</p>}

      <div aria-live="polite" style={{ marginTop: 12 }}>
        {notice && <p className={`notice notice--${notice.kind}`}>{notice.text}</p>}
      </div>

      <div style={{ marginTop: 12 }}>
        <button type="button" className="btn btn--toy" onClick={save} disabled={busy || !pet.id}>
          {busy ? 'Saving…' : 'Save food basket'}
        </button>
      </div>
    </div>
  );
}
