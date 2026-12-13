import { useEffect, useRef, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';
import { api } from '../lib/api.js';
import HabitatScene from '../components/HabitatScene.jsx';
import PetSprite from '../components/PetSprite.jsx';
import Attribution from '../components/Attribution.jsx';

// Signed-out home = the public landing page. Wallet sign-in flow itself is
// unchanged (connect -> sign nonce message -> session -> reload); everything
// around it explains the game in the normal-mode design language.
// Optional generated art lives in public/landing/ (hero-art.png,
// duel-arena.png, demo.mp4) — each slot falls back to the built-in SVG
// habitats/sprites until the file is supplied. See docs/LANDING_ASSETS.md.
const PROGRAM_ID = 'CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY';
const EXPLORER_PROGRAM = `https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`;
const EXAMPLE_SETTLE = 'https://solscan.io/tx/5CtQ6cb4N5zjGEc44mLPDayStkaTcX4TWuLxEXCvCEJDoq4LzE7Ed6mE6qZtAHGRoTttknnA5XH3vPytcU6Dq12s?cluster=devnet';

const SPECIES = [
  { species: 'cat', name: 'Cat', habitat: 'Flower meadow', mood: 'happy', blurb: 'A sunny classic. Its habitat blooms when its food tokens do.' },
  { species: 'dog', name: 'Dog', habitat: 'Flower meadow', mood: 'calm', blurb: 'Loyal and steady — mood tracks its CORE token momentum.' },
  { species: 'turtle', name: 'Turtle', habitat: 'Underwater lagoon', mood: 'calm', blurb: 'Slow and steady. Liquidity-rich NEEDS tokens keep its needs draining slowly.' },
  { species: 'fox', name: 'Fox', habitat: 'Moonlit wasteland', mood: 'happy', blurb: 'A creature of the long tail — volatile SPECIAL tokens make its battle move swing hard.' },
];

function DemoVideo() {
  const [hasVideo, setHasVideo] = useState(null);
  useEffect(() => {
    fetch('/landing/demo.mp4', { method: 'HEAD' })
      .then(r => setHasVideo(r.ok && (r.headers.get('content-type') || '').includes('video')))
      .catch(() => setHasVideo(false));
  }, []);
  if (hasVideo) {
    return (
      <video className="landing-video" controls playsInline poster="/landing/battle.png">
        <source src="/landing/demo.mp4" type="video/mp4" />
      </video>
    );
  }
  return (
    <div className="landing-video-fallback">
      <HabitatScene species="fox">
        <PetSprite pet={{ species: 'fox', stage: 'adult', mood: 'happy' }} />
      </HabitatScene>
      <p className="panel__hint">A 3-minute walkthrough: hatch, feed live tokens, care, then settle a real devnet duel on-chain.</p>
    </div>
  );
}

export default function SignIn({ reload }) {
  const { publicKey, signMessage, connected } = useWallet();
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [heroArtOk, setHeroArtOk] = useState(true);
  const [arenaArtOk, setArenaArtOk] = useState(true);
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
    <div className="landing">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="landing-hero" aria-label="CryptoTama">
        {heroArtOk ? (
          <img
            className="landing-hero-art"
            src="/landing/hero-art.png"
            alt="Pixel-art meadow with a cat, a dog, a turtle and a fox"
            onError={() => setHeroArtOk(false)}
          />
        ) : (
          <HabitatScene variant="tall">
            <PetSprite pet={{ species: 'cat', stage: 'egg' }} />
          </HabitatScene>
        )}

        <div className="welcome__card landing-hero-card">
          <p className="pixel-font landing-kicker">CRYPTO TAMAGOTCHI × SOLANA × COINGECKO</p>
          <h1>A little world that lives with the market.</h1>
          <p>Hatch a pixel pet, feed it a basket of crypto tokens, and watch how it feels as the market moves — then wager devnet SOL on it in a duel against another player.</p>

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
          <p className="landing-chips">
            <span className="coming-soon">3 token food slots</span>
            <span className="coming-soon">live CoinGecko data</span>
            <span className="coming-soon">on-chain duel escrow</span>
          </p>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────────── */}
      <section aria-label="How it works">
        <h2 className="pixel-font landing-h2">How it works</h2>
        <div className="landing-grid-3">
          <article className="panel">
            <div className="panel__title"><h3>🥚 1. Hatch</h3></div>
            <p className="panel__hint">Connect a Solana wallet, sign in, and hatch an egg. The species is a surprise — cat, dog, turtle or fox — each with its own pixel habitat.</p>
          </article>
          <article className="panel">
            <div className="panel__title"><h3>🍬 2. Pick its food</h3></div>
            <p className="panel__hint">Fill three slots from live CoinGecko search — <strong>CORE</strong> (HP &amp; mood), <strong>NEEDS</strong> (care drain), <strong>SPECIAL</strong> (battle move). SOL, BTC, ETH or any long-tail token. Stablecoins are rejected: they don't move.</p>
          </article>
          <article className="panel">
            <div className="panel__title"><h3>💚 3. Care &amp; watch</h3></div>
            <p className="panel__hint">Needs decay in real time — feed, play, clean and rest to grow from egg to adult. A token crash can sicken or kill your pet; at-risk warnings (and optional push) arrive before the worst happens.</p>
          </article>
        </div>
      </section>

      {/* ── Meet the pets ────────────────────────────────────────────────── */}
      <section aria-label="Meet the pets">
        <h2 className="pixel-font landing-h2">Meet the pets</h2>
        <div className="landing-grid-4">
          {SPECIES.map(s => (
            <article key={s.species} className="panel landing-species">
              <HabitatScene species={s.species}>
                <PetSprite pet={{ species: s.species, stage: 'adult', mood: s.mood }} />
              </HabitatScene>
              <div className="panel__title"><strong>{s.name}</strong><span className="lcd__badge">{s.habitat}</span></div>
              <p className="panel__hint">{s.blurb}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ── Duel mode + escrow contract ──────────────────────────────────── */}
      <section aria-label="Duel mode and escrow contract">
        <h2 className="pixel-font landing-h2">⚔️ Duel mode — bets locked on-chain</h2>
        <div className="landing-duel">
          <div className="panel">
            <div className="panel__title"><h3>How a duel works</h3></div>
            <ol className="landing-steps">
              <li><strong>Lock the wager.</strong> Creator and joiner each deposit the same devnet SOL into an escrow PDA — the fight cannot start until both deposits confirm.</li>
              <li><strong>Fight in real time.</strong> Simultaneous picks every round: Strike, Mend (heal) or Special (random-swing burst), with cooldowns and crits. Stats come from each pet's live token basket; neglected pets fight worse.</li>
              <li><strong>Settle on-chain.</strong> Winner takes <strong>85%</strong> of the pot, 15% is the platform fee. Draws refund. The settling key is pinned in the program — rogue settles revert.</li>
            </ol>
            <p className="panel__hint">
              Trust note: the pinned server authority chooses the winner, so settlement is trusted rather than trustless — an accepted devnet-demo trade-off (production would use an oracle/multi-sig). Devnet SOL only.
            </p>
          </div>

          <div className="panel landing-contract">
            <div className="panel__title"><h3>Escrow contract (devnet)</h3></div>
            {arenaArtOk ? (
              <img
                className="landing-arena-art"
                src="/landing/duel-arena.png"
                alt="Two pixel pets facing off in an arena"
                onError={() => setArenaArtOk(false)}
              />
            ) : (
              <div className="duel-layout">
                <HabitatScene species="cat"><PetSprite pet={{ species: 'cat', stage: 'adult', mood: 'happy' }} /></HabitatScene>
                <div className="duel-flip">
                  <HabitatScene species="fox"><PetSprite pet={{ species: 'fox', stage: 'adult', mood: 'happy' }} /></HabitatScene>
                </div>
              </div>
            )}
            <p className="landing-contract-id">
              <span className="panel__hint">Program ID</span><br />
              <code>{PROGRAM_ID}</code>
            </p>
            <div className="landing-contract-links">
              <a className="btn btn--small" href={EXPLORER_PROGRAM} target="_blank" rel="noreferrer">Program on Solana Explorer</a>
              <a className="btn btn--small" href={EXAMPLE_SETTLE} target="_blank" rel="noreferrer">Example settle tx (Solscan)</a>
            </div>
          </div>
        </div>
      </section>

      {/* ── Demo video ───────────────────────────────────────────────────── */}
      <section aria-label="Demo video">
        <h2 className="pixel-font landing-h2">Watch it live</h2>
        <div className="panel">
          <DemoVideo />
        </div>
      </section>

      {/* ── Screenshots ──────────────────────────────────────────────────── */}
      <section aria-label="Screenshots">
        <h2 className="pixel-font landing-h2">From the game</h2>
        <div className="landing-grid-2">
          <figure className="landing-shot panel">
            <img src="/landing/pet-page.png" alt="Pet page with habitat, LCD status, care tasks and live token prices" />
            <figcaption className="panel__hint">Habitat, LCD status, care loop and live CoinGecko food prices.</figcaption>
          </figure>
          <figure className="landing-shot panel">
            <img src="/landing/battle.png" alt="Duel battle with two pets in their habitats and HP meters" />
            <figcaption className="panel__hint">A real duel: opposing habitats, HP meters, move timer.</figcaption>
          </figure>
        </div>
      </section>

      <footer className="landing-footer">
        <Attribution />
        <p className="panel__hint">
          Built for the Superteam Earn Long Tail hackathon ·{' '}
          <a href="https://github.com/MayurK-cmd/SOL-Tamagotchi" target="_blank" rel="noreferrer">GitHub repo</a> ·{' '}
          <a href={EXPLORER_PROGRAM} target="_blank" rel="noreferrer">Escrow program (devnet)</a>
        </p>
      </footer>
    </div>
  );
}
