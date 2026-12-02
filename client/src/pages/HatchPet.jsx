import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';

const SPECIES = ['blob', 'cat', 'frog', 'ghost'];

export default function HatchPet({ reload }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [species, setSpecies] = useState('blob');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Give your pet a name'); return; }
    setBusy(true);
    try {
      const { pet } = await api.post('/api/pets', { name: name.trim(), species });
      await reload();
      navigate(`/pet/${pet.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Hatch a pet</h1>
      <form onSubmit={submit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input placeholder="Pet name" value={name} onChange={e => setName(e.target.value)} maxLength={20} />
        <select value={species} onChange={e => setSpecies(e.target.value)}>
          {SPECIES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
        {error && <p style={{ color: '#c00' }}>{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Hatching…' : 'Hatch!'}</button>
      </form>
    </main>
  );
}
