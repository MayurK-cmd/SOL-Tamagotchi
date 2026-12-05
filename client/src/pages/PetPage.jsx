import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';
import StatBar from '../components/StatBar.jsx';
import TokenPicker from '../components/TokenPicker.jsx';
import LoadingHabitat from '../components/LoadingHabitat.jsx';
import TokenLogo from '../components/TokenLogo.jsx';
import Attribution from '../components/Attribution.jsx';

// Mirrors server/src/config.js pet.stages (XP thresholds).
const STAGES = [
  { name: 'egg', label: 'Egg', min: 0 },
  { name: 'baby', label: 'Baby', min: 100 },
  { name: 'teen', label: 'Teen', min: 400 },
  { name: 'adult', label: 'Adult', min: 1000 }
];
const STALE_AFTER_MS = 5 * 60 * 1000; // the engine refreshes every minute; 5 min late means delayed

const MOOD_COPY = {
  happy: 'Your pet is feeling great!',
  calm: 'A quiet day in the habitat.',
  sad: 'Your food basket has had a rough day.',
  sick: 'Your pet needs attention.'
};

function growth(xp = 0) {
  const idx = STAGES.reduce((acc, s, i) => (xp >= s.min ? i : acc), 0);
  const next = STAGES[idx + 1];
  if (!next) return { pct: 100, text: `${xp} XP · MAX` };
  const span = next.min - STAGES[idx].min;
  return { pct: ((xp - STAGES[idx].min) / span) * 100, text: `${xp}/${next.min}` };
}

function healthVariant(health, mood) {
  if (health < 25) return 'danger';
  if (health < 40 || mood === 'sick') return 'warning';
  return 'health';
}

function freshness(lastUpdated, now) {
  const t = lastUpdated ? new Date(lastUpdated).getTime() : NaN;
  if (Number.isNaN(t)) return { stale: true, text: 'Market update time unavailable' };
  const age = Math.max(0, now - t);
  const mins = Math.floor(age / 60000);
  if (age > STALE_AFTER_MS) return { stale: true, text: `Market update is taking a little longer. Last update ${mins} min ago.` };
  return { stale: false, text: mins < 1 ? 'Last market update: just now' : `Last market update: ${mins} min ago` };
}

export default function PetPage() {
  const { id } = useParams();
  const [pet, setPet] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  async function load() {
    try {
      const { pet } = await api.get(`/api/pets/${id}`);
      setPet(pet);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000); // refresh while the cron runs
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => { clearInterval(timer); clearInterval(tick); };
  }, [id]);

  if (!pet && error) return <p className="notice notice--error" role="alert">{error}</p>;
  if (!pet) return <LoadingHabitat text="Loading your habitat…" />;

  const dead = pet.status === 'dead';
  const stage = STAGES.find(s => s.name === pet.stage);
  const xp = growth(pet.xp);
  const fresh = freshness(pet.lastUpdated, now);
  const health = Math.round(Math.max(0, Math.min(100, pet.health ?? 0)));
  const tokensWithData = (pet.tokens || []).filter(t => t.data);

  return (
    <div className="pet-layout">
      <div className="pet-layout__main">
        <HabitatScene species={pet.species}>
          <PetSprite pet={pet} />
        </HabitatScene>

        <section className="device" aria-label={`${pet.name} status`}>
          <div className="lcd">
            <div className="lcd__head">
              <span className="lcd__name">{pet.name}</span>
              <span className="lcd__badge">{dead ? 'Passed away' : (stage?.label || pet.stage)}</span>
            </div>
            <StatBar label="Health" value={health} variant={healthVariant(health, pet.mood)} valueText={`${health}%`} />
            <StatBar label="Growth" value={xp.pct} variant="xp" valueText={xp.text} />
            <p className="lcd__mood">
              Mood: {pet.mood}. {dead ? '' : (MOOD_COPY[pet.mood] || '')}
            </p>
            {dead && <p className="lcd__note">💀 {pet.deathReason || 'This pet has died.'}</p>}
          </div>

          <div className="controls" style={{ marginTop: 14 }}>
            <a className="btn btn--toy" href="#food-basket">Food basket</a>
            <span className="coming-soon">Scenes · coming soon</span>
          </div>
        </section>

        {error && (
          <p className="notice notice--warn" role="status">
            Can't reach the habitat right now. Showing the last known state.
          </p>
        )}
        {dead && (
          <p className="notice notice--error" role="status">
            {pet.name} has died{pet.deathReason ? `: ${pet.deathReason}` : '.'}
          </p>
        )}
      </div>

      <div className="pet-layout__side">
        <section className="panel" id="food-basket">
          <div className="panel__title"><h2>What your pet eats</h2></div>
          <p className="panel__hint">Up to 3 tokens. How they perform shapes your pet's mood and health.</p>
          <TokenPicker pet={pet} onSave={load} />
        </section>

        {tokensWithData.length > 0 && (
          <section className="panel">
            <div className="panel__title"><h2>Today's menu</h2></div>
            <div className="food-grid">
              {tokensWithData.map(t => {
                const { price, change24h } = t.data;
                const hasChange = change24h !== null && change24h !== undefined;
                const up = hasChange && change24h >= 0;
                return (
                  <div key={t.id} className="food-card">
                    <div className="food-card__head">
                      <TokenLogo src={t.thumb} symbol={t.symbol || t.id} />
                      <span className="food-card__symbol">{t.symbol || t.id}</span>
                    </div>
                    {price !== null && price !== undefined && <div className="food-card__price">${price}</div>}
                    {hasChange && (
                      <div className={`food-card__change food-card__change--${up ? 'up' : 'down'}`}>
                        {up ? '▲ ' : '▼ '}{up ? '+' : ''}{change24h?.toFixed?.(2)}% 24h
                      </div>
                    )}
                    {hasChange && <div className="food-card__effect">{up ? 'Energising' : 'Sour today'}</div>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className={`freshness${fresh.stale ? ' freshness--stale' : ''}`} role="status">
          <span className={`dot${fresh.stale ? ' dot--stale' : ''}`} aria-hidden="true" />
          <span>{fresh.text}</span>
        </div>
        <Attribution />
      </div>
    </div>
  );
}
