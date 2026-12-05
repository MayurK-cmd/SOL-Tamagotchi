import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';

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
    setError('');
    try {
      const { pet } = await api.post('/api/pets', { name: name.trim(), species });
      await reload();
      navigate(`/pet/${pet.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const label = name.trim() ? `Hatch ${name.trim()}` : 'Hatch your pet';
  const nameInvalid = error === 'Give your pet a name';

  return (
    <div className="page">
      <HabitatScene variant="short" species={species} label={`The ${species} habitat`}>
        <PetSprite pet={{ species, stage: busy ? 'egg' : 'adult', mood: 'happy', name: name.trim() }} />
      </HabitatScene>

      <form onSubmit={submit} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1>Hatch your pet</h1>

        <fieldset className="species-grid">
          <legend className="field__label" style={{ marginBottom: 8 }}>Choose a friend</legend>
          {SPECIES.map(s => (
            <label key={s} className="species-option">
              <input type="radio" name="species" value={s} checked={species === s} onChange={() => setSpecies(s)} />
              <span className="species-option__tile">
                <PetSprite pet={{ species: s, stage: 'adult', mood: 'happy', name: s }} />
                {s}
                <span className="species-option__mark" aria-hidden="true">{species === s ? '▲ chosen' : ''}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="field">
          <label className="field__label" htmlFor="pet-name">Name tag</label>
          <input
            id="pet-name"
            className={`input${nameInvalid ? ' input--invalid' : ''}`}
            placeholder="Pet name"
            value={name}
            onChange={e => { setName(e.target.value); if (nameInvalid) setError(''); }}
            maxLength={20}
            aria-invalid={nameInvalid}
            aria-describedby={error ? 'hatch-error' : undefined}
          />
        </div>

        <div aria-live="polite">
          {error && <p id="hatch-error" className="notice notice--error">{error}</p>}
        </div>

        <p className="panel__hint" style={{ margin: 0 }}>You'll choose your pet's food tokens after it hatches.</p>

        <div>
          <button className="btn btn--toy btn--lg" disabled={busy}>{busy ? 'Hatching…' : label}</button>
        </div>
      </form>
    </div>
  );
}
