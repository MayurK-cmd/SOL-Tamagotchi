import { useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';
import { api } from '../lib/api.js';

export default function SignIn({ reload }) {
  const { publicKey, signMessage, connected } = useWallet();

  useEffect(() => {
    if (!connected || !publicKey) return;
    let cancelled = false;
    (async () => {
      try {
        const { nonce, message } = await api.get(`/api/auth/nonce?wallet=${publicKey.toBase58()}`);
        const msgBytes = new TextEncoder().encode(message);
        const sig = await signMessage(msgBytes);
        const signature = Buffer.from(sig).toString('base64');
        await api.post('/api/auth/verify', { wallet: publicKey.toBase58(), nonce, signature });
        if (!cancelled) reload();
      } catch (e) {
        console.error('Sign-in failed:', e.message);
      }
    })();
    return () => { cancelled = true; };
  }, [connected, publicKey]);

  return (
    <main>
      <h1>Crypto Tamagotchi</h1>
      <p>Connect your Solana wallet to begin.</p>
      <WalletMultiButton />
    </main>
  );
}
