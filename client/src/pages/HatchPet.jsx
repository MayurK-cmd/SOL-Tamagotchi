import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';

// The species is a surprise: the server rolls cat / dog / turtle / fox.
export default function HatchPet({ reload }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Give your pet a name'); return; }
    setBusy(true);
    setError('');
    try {
      const { pet } = await api.post('/api/pets', { name: name.trim() });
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
      <HabitatScene variant="short" label="A mystery egg is waiting">
        <PetSprite pet={{ species: 'cat', stage: busy ? 'egg' : 'egg', mood: 'happy', name: name.trim() }} />
      </HabitatScene>

      <form onSubmit={submit} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1>Hatch your pet</h1>
        <p className="panel__hint">
          Your friend will be a cat, dog, turtle or fox - the egg decides, not you.
        </p>

        <div className="field">
          <label className="field__label" htmlFor="pet-name">Name tag</label>
          <input
            id="pet-name"
            placeholder="Name your pet"
            value={name}
            maxLength={20}
            onChange={e => { setName(e.target.value); if (error) setError(''); }}
            aria-invalid={nameInvalid}
          />
          {nameInvalid && <p className="field__error" role="alert">Give your pet a name first.</p>}
        </div>

        <button type="submit" className="btn btn--toy" disabled={busy}>
          {busy ? 'Hatching…' : `🥚 ${label}`}
        </button>
        {error && error !== 'Give your pet a name' && <p className="notice notice--error" role="alert">{error}</p>}
      </form>
    </div>
  );
}
