import { useState } from 'react';
import { api } from '../lib/api.js';

export default function TokenPicker({ pet, onSave }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [chosen, setChosen] = useState(pet.tokens || []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function search(e) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    const { coins } = await api.get(`/api/tokens/search?q=${encodeURIComponent(q.trim())}`);
    setResults(coins.slice(0, 8));
  }

  function add(coin) {
    if (chosen.length >= 3) { setMsg('Max 3 tokens'); return; }
    if (chosen.some(t => t.id === coin.id)) return;
    setChosen([...chosen, { id: coin.id, symbol: coin.symbol, chain: 'solana', address: '' }]);
    setMsg('');
  }

  function remove(id) {
    setChosen(chosen.filter(t => t.id !== id));
  }

  async function save() {
    setBusy(true);
    try {
      await api.put(`/api/pets/${pet.id}/tokens`, { tokens: chosen });
      setMsg('Saved');
      onSave?.();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={search} style={{ display: 'flex', gap: 8 }}>
        <input placeholder="Search CoinGecko tokens…" value={q} onChange={e => setQ(e.target.value)} />
        <button>Search</button>
      </form>

      {results.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0' }}>
          {results.map(c => (
            <li key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span>{c.name} ({c.symbol?.toUpperCase?.() || c.symbol})</span>
              <button onClick={() => add(c)}>Feed</button>
            </li>
          ))}
        </ul>
      )}

      <p>Chosen ({chosen.length}/3):</p>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {chosen.map(t => (
          <li key={t.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
            <span>{t.symbol || t.id}</span>
            <button onClick={() => remove(t.id)}>Remove</button>
          </li>
        ))}
      </ul>

      {msg && <p style={{ color: '#555' }}>{msg}</p>}
      <button className="primary" onClick={save} disabled={busy || !pet.id}>
        {busy ? 'Saving…' : 'Save tokens'}
      </button>
    </div>
  );
}
