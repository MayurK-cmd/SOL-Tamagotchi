import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { useDuel } from '../hooks/useDuel.js';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';
import StatBar from '../components/StatBar.jsx';
import Attribution from '../components/Attribution.jsx';

const MOVES = [
  { key: 'strike',  label: '⚔️ Strike',  desc: 'Direct attack' },
  { key: 'mend',    label: '💚 Mend',    desc: 'Heal yourself (3-round cooldown)' },
  { key: 'special', label: '✨ Special', desc: 'High swing move (4-round cooldown)' }
];

export default function DuelBattle() {
  const { id } = useParams();
  const { publicKey } = useWallet();
  const { duelState, events, result, connected, pickMove } = useDuel(id);
  const [duelInfo, setDuelInfo] = useState(null);
  const [timeLeft, setTimeLeft] = useState(20);
  const [picked, setPicked] = useState(false);
  const timerRef = useRef(null);
  const logRef = useRef(null);

  // Load battle metadata once.
  useEffect(() => {
    api.get(`/api/duels/${id}`).then(d => setDuelInfo(d.duel)).catch(() => {});
  }, [id]);

  // Pick timer: resets each round.
  const round = duelState?.round ?? 0;
  const prevRound = useRef(0);
  useEffect(() => {
    if (round !== prevRound.current) {
      prevRound.current = round;
      setPicked(false);
      setTimeLeft(20);
    }
  }, [round]);

  useEffect(() => {
    if (result) return;
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [round, result]);

  // Scroll log.
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [events]);

  function myMove(move) {
    if (picked || result) return;
    pickMove(move);
    setPicked(true);
  }

  // Determine which side this player is. Server stores canonical base58
  // (exact case — Solana addresses are case-sensitive), so compare exactly.
  const myWallet = publicKey?.toBase58();
  const side = duelInfo?.wallets?.a === myWallet ? 'a'
             : duelInfo?.wallets?.b === myWallet ? 'b'
             : null;

  const isActive = duelState?.status === 'active';
  const isFinished = !!result || (duelState?.status && duelState.status !== 'active');

  return (
    <div className="duel-page">
      <div className="panel__title">
        <h1 className="pixel-font duel-title">⚔️ Duel</h1>
        <span className="freshness" role="status">
          <span className={`dot${connected ? '' : ' dot--stale'}`} aria-hidden="true" />
          {connected ? 'Live' : 'Reconnecting…'}
          {duelState && ` · Round ${duelState.round}/${duelState.maxRound}`}
        </span>
      </div>

      {/* Fighters: each pet in its own habitat, LCD HP meter underneath */}
      {duelState && (
        <div className="duel-layout">
          {['a', 'b'].map(s => {
            const p = duelState.players[s];
            const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
            const isMine = s === side;
            const variant = pct > 50 ? 'health' : pct > 20 ? 'warning' : 'danger';
            return (
              <section key={s} className={`panel duel-side${isMine ? ' duel-side--mine' : ''}`} aria-label={`${p.name} fighter`}>
                <div className="panel__title">
                  <strong>{p.name} {isMine ? '(you)' : '(opponent)'}</strong>
                  <span className="lcd__badge">{p.stage}</span>
                </div>
                <p className="panel__hint">
                  {p.species} · mood: {p.mood}
                </p>
                <div className={s === 'b' ? 'duel-flip' : undefined}>
                  <HabitatScene species={p.species}>
                    <PetSprite pet={p} />
                  </HabitatScene>
                </div>
                <div className="lcd duel-lcd">
                  <StatBar
                    label="HP"
                    value={pct}
                    variant={variant}
                    valueText={`${Math.round(p.hp)} / ${Math.round(p.maxHp)}`}
                  />
                </div>
              </section>
            );
          })}
        </div>
      )}

      {!duelState && (
        <section className="panel">
          <p className="panel__hint">Waiting for both deposits to confirm on devnet…</p>
        </section>
      )}

      {duelState && <div className="duel-vs pixel-font" aria-hidden="true">VS</div>}

      {/* Timer */}
      {isActive && !isFinished && (
        <p className="duel-timer" role="status">
          {picked
            ? 'Move sent — waiting for your opponent…'
            : <>Pick a move: <strong className={timeLeft <= 5 ? 'duel-timer--low' : undefined}>{timeLeft}s</strong></>}
        </p>
      )}

      {/* Move buttons */}
      {isActive && !isFinished && side && (
        <div className="duel-controls">
          {MOVES.map(mv => {
            const player = duelState?.players?.[side];
            const onCooldown = mv.key === 'mend'    ? (player?.mendCooldown    > 0)
                             : mv.key === 'special' ? (player?.specialCooldown > 0)
                             : false;
            const cd = mv.key === 'mend' ? player?.mendCooldown : player?.specialCooldown;
            return (
              <button
                key={mv.key}
                className="btn btn--toy duel-move"
                onClick={() => myMove(mv.key)}
                disabled={picked || onCooldown}
                title={mv.desc + (onCooldown ? ` (cooldown: ${cd} rounds)` : '')}
              >
                {mv.label}
                {onCooldown && <span className="duel-move__cd">{cd}r cd</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Result */}
      {result && (
        <section className="panel duel-result" aria-live="polite">
          {result.reason === 'draw' ? (
            <h2 className="pixel-font">🤝 Draw!</h2>
          ) : result.winner === side ? (
            <h2 className="pixel-font">🏆 You Win!</h2>
          ) : (
            <h2 className="pixel-font">💀 You Lost</h2>
          )}
          <p className="panel__hint">
            {result.reason === 'forfeit' ? 'Opponent forfeited. ' : ''}
            Both pets fought with stats driven by their CoinGecko token baskets.
          </p>
          {result.txSig && (
            <p>
              <a
                className="btn btn--small"
                href={`https://explorer.solana.com/tx/${result.txSig}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
              >
                View settle transaction on Solscan
              </a>
            </p>
          )}
        </section>
      )}

      {/* Round log */}
      <section className="panel" aria-label="Round log">
        <div className="panel__title"><h2>Round log</h2></div>
        <div ref={logRef} className="duel-log">
          {events.length === 0 && <p>Waiting for the first move…</p>}
          {events.map((ev, i) => (
            <div key={i}>
              {ev.type === 'strike' && <span>⚔️ <strong>{ev.by}</strong> strikes for <strong>{ev.dmg}</strong> dmg{ev.crit ? ' (CRIT!)' : ''}</span>}
              {ev.type === 'mend'   && <span>💚 <strong>{ev.by}</strong> heals <strong>{ev.heal}</strong> HP</span>}
              {ev.type === 'special'&& <span>✨ <strong>{ev.by}</strong> uses special for <strong>{ev.dmg}</strong> dmg (swing ×{ev.swing})</span>}
            </div>
          ))}
        </div>
      </section>

      <Attribution />
      <p className="duel-meta">
        Match ID: {id}
        {duelInfo?.wagerSol && ` · Wager: ${duelInfo.wagerSol} SOL (devnet)`}
      </p>
    </div>
  );
}
