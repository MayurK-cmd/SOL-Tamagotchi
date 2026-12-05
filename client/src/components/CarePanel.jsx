import { useState } from 'react';
import { api } from '../lib/api.js';

// Toy-control style care buttons (GAME_LOGIC section 3).
const TASKS = [
  { key: 'feed', label: 'Feed', icon: '🍖' },
  { key: 'play', label: 'Play', icon: '🎾' },
  { key: 'clean', label: 'Clean', icon: '🧼' },
  { key: 'rest', label: 'Rest', icon: '💤' }
];

function cooldownText(readyAt) {
  if (!readyAt) return null;
  const ms = new Date(readyAt) - Date.now();
  if (ms <= 0) return null;
  const mins = Math.ceil(ms / 60000);
  return mins > 1 ? `${mins} min` : '<1 min';
}

export default function CarePanel({ pet, onUpdate }) {
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);

  async function doTask(task) {
    setBusy(task);
    setNotice(null);
    try {
      const res = await api.post(`/api/pets/${pet.id}/task`, { task });
      onUpdate?.(res.pet);
      if (res.hatched) setNotice({ kind: 'ok', text: 'Your egg hatched! Welcome to the world.' });
      else if (res.revived) setNotice({ kind: 'ok', text: 'Your pet is alive again, back to baby stage.' });
      else if (pet.status === 'dead') setNotice({ kind: 'info', text: `Feeding ${res.pet?.reviveFeeds ?? 0}/3. Keep feeding to revive.` });
      else setNotice({ kind: 'ok', text: `${task} done!` });
    } catch (err) {
      setNotice({ kind: 'error', text: err.message });
    } finally {
      setBusy(null);
    }
  }

  const dead = pet.status === 'dead';
  const egg = pet.stage === 'egg';

  return (
    <div className="care-panel">
      {dead ? (
        <>
          <p className="notice notice--error">{pet.name} has died{pet.deathReason ? `: ${pet.deathReason}` : '.'}</p>
          <p className="panel__hint">Feed 3 times to revive (back to baby, slots kept).</p>
          <button type="button" className="btn btn--toy" onClick={() => doTask('feed')} disabled={busy === 'feed'}>
            {busy === 'feed' ? 'Feeding…' : `Feed to revive ${pet.reviveFeeds ?? 0}/3`}
          </button>
        </>
      ) : egg ? (
        <>
          <p className="panel__hint">Your egg is ready. Give it a first touch of care to hatch.</p>
          <button type="button" className="btn btn--toy" onClick={() => doTask('hatch')} disabled={busy === 'hatch'}>
            {busy === 'hatch' ? 'Hatching…' : ' Hatch 🥚'}
          </button>
        </>
      ) : (
        <>
          <div className="care-buttons">
            {TASKS.map(t => {
              const cd = cooldownText(pet.taskCooldowns?.[t.key]);
              return (
                <button
                  key={t.key}
                  type="button"
                  className="care-btn"
                  onClick={() => doTask(t.key)}
                  disabled={Boolean(busy) || Boolean(cd) || (pet.resting && t.key !== 'rest')}
                  title={cd ? `Ready in ${cd}` : t.label}
                >
                  <span className="care-btn__icon" aria-hidden="true">{t.icon}</span>
                  <span className="care-btn__label">{busy === t.key ? '…' : t.label}</span>
                  {cd && <span className="care-btn__cd">{cd}</span>}
                </button>
              );
            })}
          </div>
          {pet.resting && <p className="panel__hint">💤 Resting - energy is recovering. No battles while resting.</p>}
        </>
      )}

      {notice && <p className={`notice notice--${notice.kind}`} style={{ marginTop: 10 }}>{notice.text}</p>}
    </div>
  );
}
