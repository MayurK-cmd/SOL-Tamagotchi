import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { Connection, Transaction } from '@solana/web3.js';
import { api } from '../lib/api.js';
import Attribution from '../components/Attribution.jsx';

// Duel lobby: list open duels, create a new one, join an existing one.
// Deposits are real devnet SOL locked in the escrow PDA before the fight
// (see server/src/duel/escrow.js); the server settles on-chain afterwards.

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

  async function signAndSend(txBase64, blockhashInfo) {
    const rpcUrl = import.meta.env.VITE_SOLANA_RPC_URL || 'https://api.devnet.solana.com';
    const conn = new Connection(rpcUrl, 'confirmed');
    const txBuf = Buffer.from(txBase64, 'base64');
    const tx = Transaction.from(txBuf);
    const signed = await signTransaction(tx);
    const sig = await conn.sendRawTransaction(signed.serialize());
    // Use the server-issued blockhash/lastValidBlockHeight when available so
    // confirmation doesn't hang past blockhash expiry if wallet signing was slow.
    if (blockhashInfo?.blockhash && blockhashInfo?.lastValidBlockHeight) {
      await conn.confirmTransaction(
        { signature: sig, blockhash: blockhashInfo.blockhash, lastValidBlockHeight: blockhashInfo.lastValidBlockHeight },
        'confirmed'
      );
    } else {
      await conn.confirmTransaction(sig, 'confirmed');
    }
    return sig;
  }

  async function createDuel() {
    if (!publicKey) return setStatus('Connect your wallet first.');
    setLoading(true);
    setStatus('Creating duel…');
    try {
      const res = await api.post('/api/duels', { wagerSol: parseFloat(wagerSol) });
      setStatus('Sign and send the escrow deposit…');
      await signAndSend(res.depositTx, res);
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
      await signAndSend(res.depositTx, res);
      setStatus('Deposit sent! Duel starting…');
      navigate(`/duel/${matchId}`);
    } catch (e) {
      setStatus('Error: ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="duel-page">
      <h1 className="pixel-font duel-title">⚔️ Duel Lobby</h1>

      <section className="panel" aria-label="Challenge someone">
        <div className="panel__title"><h2>Challenge someone</h2></div>
        <p className="panel__hint">
          Devnet SOL only. The wager is locked in the on-chain escrow PDA before the fight —
          winner takes 85% of the pot, 15% is the platform fee. Pet stats come from each
          fighter&apos;s CoinGecko token basket (CORE / NEEDS / SPECIAL).
        </p>
        <div className="duel-create">
          <label className="duel-wager">
            Wager (SOL):
            <input
              className="input duel-wager__input"
              type="number"
              min="0.001"
              step="0.001"
              value={wagerSol}
              onChange={e => setWagerSol(e.target.value)}
            />
          </label>
          <button className="btn btn--toy" onClick={createDuel} disabled={loading}>
            {loading ? 'Working…' : 'Create Duel'}
          </button>
        </div>
      </section>

      {status && <p className="notice notice--info" role="status">{status}</p>}

      <section aria-label="Open duels">
        <div className="panel__title"><h2>Open duels</h2></div>
        {duels.length === 0 && <p className="panel__hint">No open duels right now.</p>}
        {duels.map(d => (
          <div key={d.matchId} className="panel duel-open">
            <div>
              <strong>{d.snapA?.name || 'Unknown'}</strong>
              <span className="panel__hint"> ({d.snapA?.species || '?'}, {d.snapA?.stage || '?'})</span>
              <span className="duel-open__wager">Wager: {d.wagerSol} SOL</span>
            </div>
            <button
              className="btn btn--small"
              onClick={() => joinDuel(d.matchId)}
              disabled={loading || d.creatorWallet === publicKey?.toBase58()}
            >
              {d.creatorWallet === publicKey?.toBase58() ? 'Your duel' : 'Join'}
            </button>
            <div className="duel-open__id">{d.matchId}</div>
          </div>
        ))}
        <button className="btn btn--small" onClick={loadDuels} style={{ marginTop: 8 }}>
          Refresh
        </button>
      </section>

      <Attribution />
    </div>
  );
}
