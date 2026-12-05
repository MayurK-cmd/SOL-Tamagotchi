import { useEffect, useRef, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';

export default function SignIn({ reload }) {
  const { publicKey, signMessage, connected } = useWallet();
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const started = useRef('');

  useEffect(() => {
    if (!connected || !publicKey) { started.current = ''; return; }
    // One signature request per wallet/attempt (StrictMode runs effects twice in dev).
    const key = `${publicKey.toBase58()}:${attempt}`;
    if (started.current === key) return;
    started.current = key;
    (async () => {
      setSigning(true);
      setError('');
      try {
        const { nonce, message } = await api.get(`/api/auth/nonce?wallet=${publicKey.toBase58()}`);
        const msgBytes = new TextEncoder().encode(message);
        const sig = await signMessage(msgBytes);
        const signature = Buffer.from(sig).toString('base64');
        await api.post('/api/auth/verify', { wallet: publicKey.toBase58(), nonce, signature });
        reload();
      } catch (e) {
        console.error('Sign-in failed:', e.message);
        const rejected = /reject|declin|denied|cancel/i.test(e.message || '');
        setError(rejected
          ? 'The signature request was declined. Sign the message to enter your world.'
          : `We couldn't verify your wallet: ${e.message || 'unknown error'}`);
      } finally {
        setSigning(false);
      }
    })();
  }, [connected, publicKey, attempt]);

  return (
    <div className="welcome">
      <HabitatScene variant="tall">
        <PetSprite pet={{ species: 'blob', stage: 'egg' }} />
      </HabitatScene>

      <section className="welcome__card">
        <h1>A little world that lives with the market.</h1>
        <p>Hatch a pixel pet, feed it a basket of crypto tokens, and watch how it feels as the market moves.</p>

        {signing ? (
          <p className="notice notice--info" role="status" style={{ marginBottom: 0 }}>Checking your wallet…</p>
        ) : (
          <div className="wallet-slot"><WalletMultiButton /></div>
        )}

        <div aria-live="polite">
          {error && (
            <div className="notice notice--error" style={{ marginTop: 12 }}>
              {error}{' '}
              {connected && <button type="button" className="btn btn--small" onClick={() => setAttempt(a => a + 1)}>Try again</button>}
            </div>
          )}
        </div>

        <p className="welcome__trust">
          You prove you own your wallet with a signature. We never need your seed phrase.
        </p>
      </section>
    </div>
  );
}
