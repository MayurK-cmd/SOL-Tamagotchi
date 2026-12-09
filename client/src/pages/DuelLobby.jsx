import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { Connection, Transaction } from '@solana/web3.js';
import { api } from '../lib/api.js';

// Minimal duel lobby: list open duels, create a new one, join an existing one.
// UI polish deferred. Functional for playtesting.

export default function DuelLobby() {
  const [duels, setDuels] = useState([]);
  const [wagerSol, setWagerSol] = useState('0.01');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const { publicKey, signTransaction } = useWallet();
  const navigate = useNavigate();

  async function loadDuels() {
    try {
      const { duels: d } = await api.get('/api/duels');
      setDuels(d || []);
    } catch {}
  }

  useEffect(() => {
    loadDuels();
    const t = setInterval(loadDuels, 10_000);
    return () => clearInterval(t);
  }, []);

  async function signAndSend(txBase64) {
    const conn = new Connection('https://api.devnet.solana.com', 'confirmed');
    const txBuf = Buffer.from(txBase64, 'base64');
    const tx = Transaction.from(txBuf);
    const signed = await signTransaction(tx);
    const sig = await conn.sendRawTransaction(signed.serialize());
    await conn.confirmTransaction(sig, 'confirmed');
    return sig;
  }

  async function createDuel() {
    if (!publicKey) return setStatus('Connect your wallet first.');
    setLoading(true);
    setStatus('Creating duel…');
    try {
      const res = await api.post('/api/duels', { wagerSol: parseFloat(wagerSol) });
      setStatus('Sign and send the escrow deposit…');
      await signAndSend(res.depositTx);
      setStatus('Deposit sent! Waiting for joiner… your matchId: ' + res.matchId);
      navigate(`/duel/${res.matchId}`);
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  async function joinDuel(matchId) {
    if (!publicKey) return setStatus('Connect your wallet first.');
    setLoading(true);
    setStatus('Joining duel…');
    try {
      const res = await api.post(`/api/duels/${matchId}/join`, {});
      setStatus('Sign and send your deposit…');
      await signAndSend(res.depositTx);
      setStatus('Deposit sent! Duel starting…');
      navigate(`/duel/${matchId}`);
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', padding: 24 }}>
      <h1 className="pixel-font" style={{ marginBottom: 16 }}>⚔️ Duel Lobby</h1>

      <section style={{ marginBottom: 24, padding: 16, border: '1px solid var(--border)', borderRadius: 8 }}>
        <h2 style={{ marginBottom: 10 }}>Challenge someone</h2>
        <p style={{ fontSize: '0.85rem', marginBottom: 10, opacity: 0.7 }}>
          Devnet SOL only. The escrow locks both players' bets; server settles on-chain after the duel.
        </p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label>
            Wager (SOL):{' '}
            <input
              className="input"
              type="number"
              min="0.001"
              step="0.001"
              value={wagerSol}
              onChange={e => setWagerSol(e.target.value)}
              style={{ width: 90 }}
            />
          </label>
          <button className="btn btn--toy" onClick={createDuel} disabled={loading}>
            {loading ? 'Working…' : 'Create Duel'}
          </button>
        </div>
      </section>

      {status && <p className="notice notice--info">{status}</p>}

      <section>
        <h2 style={{ marginBottom: 10 }}>Open duels</h2>
        {duels.length === 0 && <p style={{ opacity: 0.6 }}>No open duels right now.</p>}
        {duels.map(d => (
          <div key={d.matchId} className="panel" style={{ marginBottom: 10, padding: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>{d.snapA?.name || 'Unknown'}</strong>
                {' '}({d.snapA?.species || '?'}, {d.snapA?.stage || '?'})
                <span style={{ marginLeft: 12, opacity: 0.7 }}>
                  Wager: {d.wagerSol} SOL
                </span>
              </div>
              <button
                className="btn btn--small"
                onClick={() => joinDuel(d.matchId)}
                disabled={loading || d.creatorWallet === publicKey?.toBase58()}
              >
                {d.creatorWallet === publicKey?.toBase58() ? 'Your duel' : 'Join'}
              </button>
            </div>
            <div style={{ fontSize: '0.75rem', opacity: 0.5, marginTop: 4 }}>
              {d.matchId}
            </div>
          </div>
        ))}
        <button className="btn btn--small" onClick={loadDuels} style={{ marginTop: 8 }}>
          Refresh
        </button>
      </section>
    </div>
  );
}
