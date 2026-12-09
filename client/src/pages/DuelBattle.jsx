import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { useDuel } from '../hooks/useDuel.js';
import { api } from '../lib/api.js';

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

  // Determine which side this player is.
  const myWallet = publicKey?.toBase58().toLowerCase();
  const side = duelInfo?.wallets?.a === myWallet ? 'a'
             : duelInfo?.wallets?.b === myWallet ? 'b'
             : null;
  const me = duelState?.players?.[side];
  const opp = duelState?.players?.[side === 'a' ? 'b' : 'a'];

  const isActive = duelState?.status === 'active';
  const isFinished = !!result || (duelState?.status && duelState.status !== 'active');

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h1 className="pixel-font" style={{ margin: 0 }}>⚔️ Duel</h1>
        <span style={{ fontSize: '0.8rem', opacity: 0.6 }}>
          {connected ? '🟢 live' : '🔴 reconnecting…'}
          {duelState && ` · Round ${duelState.round}/${duelState.maxRound}`}
        </span>
      </div>

      {/* HP bars */}
      {duelState && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
          {(['a','b']).map(s => {
            const p = duelState.players[s];
            const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
            const isMine = s === side;
            return (
              <div key={s} className="panel" style={{ padding: 12 }}>
                <div style={{ fontWeight: 600 }}>
                  {p.name} {isMine ? '(you)' : '(opponent)'}
                </div>
                <div style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: 6 }}>
                  {p.species} · {p.stage} · mood: {p.mood}
                </div>
                <div style={{ background: 'var(--border)', borderRadius: 4, height: 12, overflow: 'hidden' }}>
                  <div style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: pct > 50 ? 'var(--teal, #14b8a6)' : pct > 20 ? 'var(--warning, #f97316)' : '#ef4444',
                    transition: 'width 0.3s'
                  }} />
                </div>
                <div style={{ fontSize: '0.78rem', marginTop: 4 }}>
                  {Math.round(p.hp)} / {p.maxHp} HP
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Timer */}
      {isActive && !isFinished && (
        <div style={{ textAlign: 'center', marginBottom: 12 }}>
          {picked
            ? <span style={{ opacity: 0.7 }}>Move sent – waiting for opponent…</span>
            : <span>Pick a move: <strong style={{ color: timeLeft <= 5 ? '#ef4444' : 'inherit' }}>{timeLeft}s</strong></span>
          }
        </div>
      )}

      {/* Move buttons */}
      {isActive && !isFinished && side && (
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 20 }}>
          {MOVES.map(mv => {
            const player = duelState?.players?.[side];
            const onCooldown = mv.key === 'mend'    ? (player?.mendCooldown    > 0)
                             : mv.key === 'special' ? (player?.specialCooldown > 0)
                             : false;
            return (
              <button
                key={mv.key}
                className="btn btn--toy"
                onClick={() => myMove(mv.key)}
                disabled={picked || onCooldown}
                title={mv.desc + (onCooldown ? ` (cooldown: ${mv.key === 'mend' ? player?.mendCooldown : player?.specialCooldown} rounds)` : '')}
                style={{ opacity: onCooldown ? 0.5 : 1 }}
              >
                {mv.label}
                {onCooldown && (
                  <span style={{ display: 'block', fontSize: '0.68rem', marginTop: 2 }}>
                    {mv.key === 'mend' ? player?.mendCooldown : player?.specialCooldown}r cd
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="panel" style={{ textAlign: 'center', padding: 20, marginBottom: 20 }}>
          {result.reason === 'draw' ? (
            <h2>🤝 Draw!</h2>
          ) : result.winner === side ? (
            <h2>🏆 You Win!</h2>
          ) : (
            <h2>💀 You Lost</h2>
          )}
          <p>{result.reason === 'forfeit' ? 'Opponent forfeited.' : ''}</p>
          {result.txSig && (
            <p>
              <a
                href={`https://explorer.solana.com/tx/${result.txSig}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--teal, #14b8a6)' }}
              >
                View settle transaction on Solscan
              </a>
            </p>
          )}
        </div>
      )}

      {/* Round log */}
      <div>
        <h3 style={{ marginBottom: 6, fontSize: '0.9rem' }}>Round log</h3>
        <div
          ref={logRef}
          style={{ maxHeight: 200, overflowY: 'auto', fontSize: '0.8rem', opacity: 0.8, border: '1px solid var(--border)', borderRadius: 6, padding: 8 }}
        >
          {events.length === 0 && <p style={{ margin: 0 }}>Waiting for the first move…</p>}
          {events.map((ev, i) => (
            <div key={i}>
              {ev.type === 'strike' && <span>⚔️ <strong>{ev.by}</strong> strikes for <strong>{ev.dmg}</strong> dmg{ev.crit ? ' (CRIT!)' : ''}</span>}
              {ev.type === 'mend'   && <span>💚 <strong>{ev.by}</strong> heals <strong>{ev.heal}</strong> HP</span>}
              {ev.type === 'special'&& <span>✨ <strong>{ev.by}</strong> uses special for <strong>{ev.dmg}</strong> dmg (swing ×{ev.swing})</span>}
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 16, fontSize: '0.75rem', opacity: 0.5, textAlign: 'center' }}>
        Match ID: {id}
        {duelInfo?.wagerSol && ` · Wager: ${duelInfo.wagerSol} SOL (devnet)`}
      </div>
    </div>
  );
}
