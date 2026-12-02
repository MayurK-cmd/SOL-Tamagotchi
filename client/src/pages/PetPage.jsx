import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import PetSprite from '../components/PetSprite.jsx';
import StatBar from '../components/StatBar.jsx';
import TokenPicker from '../components/TokenPicker.jsx';
import Attribution from '../components/Attribution.jsx';

export default function PetPage() {
  const [pet, setPet] = useState(null);
  const [error, setError] = useState('');
  const id = window.location.pathname.split('/').pop();

  async function load() {
    try {
      const { pet } = await api.get(`/api/pets/${id}`);
      setPet(pet);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000); // refresh while the cron runs
    return () => clearInterval(timer);
  }, []);

  if (error) return <main><p style={{ color: '#c00' }}>{error}</p></main>;
  if (!pet) return <main>Loading…</main>;

  return (
    <main>
      <h1>{pet.name}</h1>

      <div className="card">
        <PetSprite pet={pet} />
        <p style={{ textAlign: 'center' }}>Stage: {pet.stage} · Mood: {pet.mood}</p>
        <StatBar label="Health" value={pet.health} color="#4caf50" />
        <StatBar label="XP" value={Math.min(100, (pet.xp / 1000) * 100)} color="#6b4ce6" />
        {pet.status === 'dead' && (
          <p style={{ color: '#c00' }}>💀 Died: {pet.deathReason}</p>
        )}
      </div>

      <div className="card">
        <h2>Food (up to 3 tokens)</h2>
        <TokenPicker pet={pet} onSave={load} />
      </div>

      {pet.tokens?.some(t => t.data) && (
        <div className="card">
          <h2>What it's eating</h2>
          {pet.tokens.filter(t => t.data).map(t => (
            <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14 }}>
              <span>{t.symbol || t.id}</span>
              <span>
                {t.data.price !== null && t.data.price !== undefined && <>${t.data.price} · </>}
                {t.data.change24h !== null && t.data.change24h !== undefined && (
                  <span style={{ color: t.data.change24h >= 0 ? '#2e7d32' : '#c62828' }}>
                    {t.data.change24h >= 0 ? '+' : ''}{t.data.change24h?.toFixed?.(2)}% 24h
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="attribution">
        Last updated {new Date(pet.lastUpdated).toLocaleString()}. Stats refresh every 5 minutes.
      </p>
      <Attribution />
    </main>
  );
}
