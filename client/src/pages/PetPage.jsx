import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLivePet } from '../hooks/useLivePet.js';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';
import StatBar from '../components/StatBar.jsx';
import SlotPicker from '../components/SlotPicker.jsx';
import CarePanel from '../components/CarePanel.jsx';
import LoadingHabitat from '../components/LoadingHabitat.jsx';
import TokenLogo from '../components/TokenLogo.jsx';
import Attribution from '../components/Attribution.jsx';
import DemoPanel from '../components/DemoPanel.jsx';
import RiskBanner from '../components/RiskBanner.jsx';
import { usePush } from '../hooks/usePush.js';

const STAGES = ['egg', 'baby', 'teen', 'adult'];
const MOOD_COPY = {
  happy: 'Feeling great!',
  calm: 'A quiet day in the habitat.',
  sad: 'The food basket has had a rough day.',
  sick: 'Your pet needs attention.'
};

const NEED_META = [
  { key: 'hunger', label: 'Hunger' },
  { key: 'energy', label: 'Energy' },
  { key: 'hygiene', label: 'Hygiene' },
  { key: 'happiness', label: 'Happiness' }
];

function stageProgress(stage, carePoints) {
  const i = STAGES.indexOf(stage);
  const next = STAGES[i + 1];
  const thresholds = { egg: 0, baby: 30, teen: 100, adult: 100 };
  if (!next) return { pct: 100, text: `${carePoints} care pts · MAX` };
  const target = thresholds[next];
  const base = thresholds[stage];
  const pct = Math.min(100, Math.max(0, ((carePoints - base) / (target - base)) * 100));
  return { pct, text: `${Math.floor(carePoints)}/${target} care` };
}

function slotFresh(slots) {
  const times = ['core', 'needs', 'special']
    .map(k => slots?.[k]?.updatedAt)
    .filter(Boolean)
    .map(Number);
  if (!times.length) return { stale: true, text: 'No market data yet - pick slots first.' };
  const age = Date.now() - Math.max(...times);
  if (age > 5 * 60000) return { stale: true, text: `Market data delayed (${Math.floor(age / 60000)} min old).` };
  return { stale: false, text: age < 65000 ? 'Market data: just updated' : `Market data: ${Math.floor(age / 60000)} min old` };
}

export default function PetPage() {
  const { id } = useParams();
  const { pet, connected, away, refresh, setPet } = useLivePet(id);
  const [now, setNow] = useState(Date.now());
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [nameError, setNameError] = useState('');
  const [demoEnabled, setDemoEnabled] = useState(false);

  useEffect(() => {
    api.get('/api/demo/status').then(d => setDemoEnabled(d.enabled)).catch(() => {});
  }, []);

  usePush(!!pet && pet.status === 'alive');

  async function saveName(e) {
    e.preventDefault();
    const name = draftName.trim();
    if (!name || name.length > 20) { setNameError('1 to 20 characters, please.'); return; }
    try {
      const res = await api.put(`/api/pets/${pet.id}/name`, { name });
      setPet(res.pet);
      setEditingName(false);
      setNameError('');
    } catch (err) {
      setNameError(err.message);
    }
  }

  function startEdit() {
    setDraftName(pet.name || '');
    setNameError('');
    setEditingName(true);
  }

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  if (!pet) return <LoadingHabitat text="Loading your habitat…" />;

  const dead = pet.status === 'dead';
  const growth = stageProgress(pet.stage, pet.carePoints || 0);
  const health = Math.round(pet.health ?? 0);
  const fresh = slotFresh(pet.slots);
  const slotTokens = ['core', 'needs', 'special']
    .map(k => ({ key: k, ...pet.slots?.[k] }))
    .filter(s => s.id);

  return (
    <div className="pet-layout">
      <div className="pet-layout__main">
        <HabitatScene species={pet.species}>
          <PetSprite pet={pet} />
        </HabitatScene>

        <section className="device" aria-label={`${pet.name} status`}>
          <div className="lcd">
            <div className="lcd__head">
              {editingName ? (
                <form onSubmit={saveName} className="name-edit" style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input"
                    value={draftName}
                    maxLength={20}
                    onChange={e => setDraftName(e.target.value)}
                    aria-label="New pet name"
                    autoFocus
                  />
                  <button type="submit" className="btn btn--small">Save</button>
                  <button type="button" className="btn btn--small" onClick={() => setEditingName(false)}>×</button>
                </form>
              ) : (
                <span className="lcd__name">
                  {pet.name} <span className="lcd__species pixel-font">{pet.species}</span>
                  <button type="button" className="name-edit__btn" onClick={startEdit} aria-label={`Rename ${pet.name}`} title="Rename">✎</button>
                </span>
              )}
              <span className="lcd__badge">{dead ? 'Passed away' : pet.stage}</span>
            </div>
            {nameError && <p className="notice notice--error" style={{ marginTop: 6 }}>{nameError}</p>}
            <StatBar label="Health" value={health} variant={health < 25 ? 'danger' : health < 40 ? 'warning' : 'health'} valueText={`${health}%`} />
            <StatBar label="Care" value={pet.careLevel} variant="xp" valueText={`${pet.careLevel}%`} />
            <StatBar label="Growth" value={growth.pct} variant="xp" valueText={growth.text} />
            {NEED_META.map(n => (
              <StatBar key={n.key} label={n.label} value={pet.needs?.[n.key]} variant="need" valueText={`${Math.round(pet.needs?.[n.key] ?? 0)}%`} />
            ))}
            <p className="lcd__mood">
              Mood: {pet.mood}. {dead ? '' : (MOOD_COPY[pet.mood] || '')}
            </p>
            {dead && <p className="lcd__note">💀 {pet.deathReason || 'This pet has died.'}</p>}
          </div>

          <div className="controls" style={{ marginTop: 14 }}>
            <a className="btn btn--toy" href="#slots">Food slots</a>
            <span className="coming-soon">{connected ? 'Live · 5s' : 'Live reconnecting…'}</span>
          </div>
        </section>

        <RiskBanner warnings={pet.atRiskWarnings} />

        {away && (          <section className="panel" aria-label="While you were gone">
            <div className="panel__title"><h2>While you were gone</h2></div>
            <p className="panel__hint">
              Away {away.minutes >= 60 ? `${Math.floor(away.minutes / 60)} h ${away.minutes % 60} min` : `${away.minutes} min`}
              {' '}· care +{away.careGained}
              {away.biggestMove && <> · biggest move: {away.biggestMove.symbol} {away.biggestMove.move > 0 ? '+' : ''}{away.biggestMove.move}%</>}
            </p>
          </section>
        )}
      </div>

      <div className="pet-layout__side">
        <section className="panel">
          <div className="panel__title"><h2>Care for {pet.name}</h2></div>
          <CarePanel pet={pet} onUpdate={setPet} />
        </section>

        <section className="panel" id="slots">
          <div className="panel__title"><h2>Food slots</h2></div>
          <p className="panel__hint">CORE drives HP and mood, NEEDS drives care, SPECIAL powers the battle move.</p>
          <SlotPicker pet={pet} onSave={refresh} />
        </section>

        {slotTokens.length > 0 && (
          <section className="panel">
            <div className="panel__title"><h2>Today's menu</h2></div>
            <div className="food-grid">
              {slotTokens.map(s => {
                const up = (s.change24h ?? 0) >= 0;
                return (
                  <div key={s.id} className="food-card">
                    <div className="food-card__head">
                      <TokenLogo src={s.thumb} symbol={s.symbol || s.id} />
                      <span className="food-card__symbol">{(s.symbol || s.id).toUpperCase()}</span>
                      <span className="food-card__slot pixel-font">{s.key}</span>
                    </div>
                    {s.price != null && <div className="food-card__price">${s.price < 0.01 ? s.price.toExponential(2) : s.price}</div>}
                    {s.change24h != null && (
                      <div className={`food-card__change food-card__change--${up ? 'up' : 'down'}`}>
                        {up ? '▲ +' : '▼ '}{s.change24h.toFixed(2)}% 24h
                      </div>
                    )}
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
        {demoEnabled && <DemoPanel onDemoPet={p => { setPet(p); refresh(); }} />}
        <Attribution />
      </div>
    </div>
  );
}
