<p align="center">
  <img src="docs/banner.svg" alt="CryptoTama: a little world that lives with the market" width="100%" />
</p>

# 🐣 CryptoTama

A Tamagotchi that lives on Solana and eats real crypto tokens. Feed it up to 3 tokens from CoinGecko — their price, volume and liquidity decide if your pet is happy, sick, grows, dies… and how hard it fights in duels against other players' pets.

Built for the Superteam Earn **Long Tail** hackathon (CoinGecko API × Solana, Consumer track).

## Screenshots

| | |
|---|---|
| ![Welcome screen with pixel habitat and egg](docs/screenshots/welcome.png) | ![Pet page: habitat, LCD status, care tasks, food slots with live CoinGecko prices](docs/screenshots/pet-page.png) |
| ![Duel lobby: create a devnet SOL wager duel](docs/screenshots/duel-lobby.png) | ![Battle: two pets face off in their habitats with LCD HP meters](docs/screenshots/battle.png) |

## How it works

1. **Connect your Solana wallet** and sign a message to log in (no password, no seed phrase). Wallet addresses are base58 and case-sensitive — they are stored and compared in exact case everywhere.
2. **Hatch a pet.** The species is a surprise — the server rolls cat, dog, turtle or fox — and the `hatch` care task opens the egg.
3. **Pick up to 3 tokens as food**, one per named slot, searching live CoinGecko data:
   - **CORE** drives base HP, attack and mood
   - **NEEDS** drives how fast care needs drain and how much care tasks restore
   - **SPECIAL** powers the special battle move
   Any CoinGecko coin can be food — SOL, BTC, ETH and long-tail tokens alike (stablecoins are the one rejection: they don't move). Tokens that have a Solana DEX pool additionally feed real onchain liquidity into the stats; others fall back to volume/market-cap.
4. **The market runs your pet.** Every 60s the server pulls fresh batched market data (24h change, volume, market cap) and onchain pool liquidity, smoothing it with an exponential moving average. A 5s game tick pushes updated pet state to your browser over WebSocket; a minutely job records snapshots and applies the long-term rules:
   - **Mood** — basket momentum: up = happy, down = sad, low care/health = sick
   - **Health** — falls when volume/liquidity drains
   - **Needs & care** — hunger, energy (with a locking *rest*), hygiene and happiness decay over time; feed/play/clean/rest tasks restore them and earn care points: Egg → Baby → Teen (30) → Adult (100). Away pets drain slower and still age.
   - **Death** — any food token drops ≥80% in 24h (or liquidity collapses): your pet dies. Three feed tasks within the revive window bring it back as a baby.
   - **At-risk warnings** — a token down ≥50% shows an amber warning (and optional Web Push) *before* the death rule can fire.
5. **Duel mode ("Battle")** — challenge another player with a devnet SOL wager:
   - Both wagers are **locked in an on-chain escrow PDA before the fight starts** — the battle cannot begin until both deposits confirm on devnet.
   - Real-time rounds, both players pick simultaneously (20s per pick, timeout = Strike): **Strike** (CORE attack), **Mend** (heal, 3-round cooldown), **Special** (SPECIAL damage with a random swing, 4-round cooldown), 15% crits, 30-round cap (higher HP% wins), disconnect forfeit after the reconnect window.
   - Stats are snapshotted from each pet's live CoinGecko basket at duel start; neglected pets (low care level) fight measurably worse.
   - On the final round the server authority settles **on-chain**: winner takes **85%** of the pot, **15%** is the platform fee. Draws and abandoned matches are refunded via `cancel`. The settle transaction is linked from the result screen.

### Judge shortcut: demo mode

Set `DEMO_MODE=true` in `server/.env` and restart. On the pet page a demo panel appears:

- **Instant Adult** — a pre-aged pet with three fixture tokens, playable immediately
- **Simulate Rug** — crashes the CORE token so the at-risk warning → death flow is visible in under a minute

The game clock runs 60× faster in demo mode. Demo actions are blocked server-side when `DEMO_MODE` is off, and demo pets are marked and excluded from duels.

## How CoinGecko API is used

CoinGecko is the game engine — every pet stat traces back to its data. All calls go through one server module (`server/src/services/coingecko.js`) with caching, a rate limiter and 429 backoff; the API key never reaches the browser:

- `/search` — token picker (unfiltered: majors and long-tail alike)
- `/coins/markets` — batched price, 24h/7d change, volume, market cap for every slotted token
- `/coins/{id}` — platform contract address + token categories (stablecoin detection)
- `/onchain/networks/solana/tokens/{address}` and `.../pools` — real pool liquidity (`reserve_in_usd`) and trade counts

"Data provided by [CoinGecko](https://www.coingecko.com)" is shown on every screen that displays market data, including the duel screens. Note the onchain endpoints need a CoinGecko API key — without one, pool liquidity/trade data is skipped and stats fall back to volume/market-cap (search and markets still work).

## How Solana is used

- **Wallet sign-in**: nonce + ed25519 signature verified server-side with tweetnacl; sessions are JWT httpOnly cookies.
- **Duel escrow program** (`duel_escrow`, Anchor, **devnet**): deployed at `CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY`. One PDA per match (`seeds = ["match", creator, match_id]`): `create_match` escrows the creator's wager, `join_match` escrows an equal wager, `settle` pays 85/15 and drains the PDA, `cancel` refunds. The settling authority pubkey is **pinned in the program** — only that keypair can settle/cancel, and rogue settle attempts revert on-chain (6007).
- **Trust note:** the pinned server authority still *chooses* the winner, so settlement is trusted, not trustless — an accepted trade-off for this devnet demo (production would need a verifiable result/oracle or multi-sig). Devnet SOL only; no real money, no custody beyond the duel pot.

## Run it

Prerequisites: Node 20+ (tested on 22/24), npm. MongoDB Atlas **or** nothing (in-memory fallback). A CoinGecko Demo/Pro key is recommended (server-only).

```
# server (new terminal)
cd server
cp .env.example .env     # fill in the values below
npm install
npm run dev              # http://localhost:3001

# client (new terminal)
cd client
npm install
npm run dev              # http://localhost:5173
```

Notes:

- Without `MONGODB_URI` the server uses a throwaway in-memory MongoDB (data lost on restart) — handy for trying the game and for the e2e scripts (`USE_IN_MEMORY_MONGO=true` forces this even if a URI is set).
- For duels you also need `DUEL_AUTHORITY_KEYPAIR` (base58 secret of the pinned authority), `DUEL_TREASURY_WALLET` and `DUEL_PROGRAM_ID` set; both players need devnet SOL (faucet: https://faucet.solana.com).

### Single-service deploy (optional)

The server can serve the built client from the same origin (recommended — the duel/pet WebSockets connect to `window.location.host`):

```
cd client && npm run build
cd ../server && SERVE_CLIENT=true npm start   # serves client/dist + /api + /ws on PORT
```

### Rebuilding the Anchor program

The program source is in `programs/duel-escrow`. On Windows/WSL:

```
wsl -- bash -lc 'cd /mnt/d/code/web3/STxCG && anchor build'          # or: npm run anchor:build
solana program deploy target/deploy/duel_escrow.so \
  --program-id CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY --url devnet
```

(Keep `declare_id!` in `lib.rs`, `Anchor.toml` and `DUEL_PROGRAM_ID` in sync — that drift bit us once.)

## Env vars

| Name | What it is |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `COINGECKO_API_KEY` | CoinGecko Demo or Pro key (server only, never in client code) |
| `COINGECKO_BASE_URL` | `https://api.coingecko.com/api/v3` (or the pro-api variant) |
| `JWT_SECRET` | random string for sessions — set a real secret in production |
| `CLIENT_ORIGIN` | frontend URL for CORS (your deployed origin) |
| `SOLANA_RPC_URL` | Solana cluster RPC (devnet for duels) |
| `PORT` | server port (default 3001) |
| `DUEL_PROGRAM_ID` | deployed `duel_escrow` program id |
| `DUEL_AUTHORITY_KEYPAIR` | base58 secret key of the pinned server authority. Never commit. |
| `DUEL_TREASURY_WALLET` | wallet receiving the 15% duel fee |
| `DEMO_MODE` | `true` enables the judge demo panel + 60× clock |
| `USE_IN_MEMORY_MONGO` | `true` forces throwaway in-memory MongoDB (e2e/tests) |
| `SERVE_CLIENT` | `true` serves the built client from Express (single-service deploy) |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web Push keys (optional) |

## Tests

```
cd server && npm test
# 64 unit tests: pet engine, care loop, duel engine, auth signatures
# (incl. wallet-casing regression), CoinGecko wrapper, escrow PDA wiring
```

End-to-end scripts (server running; use `USE_IN_MEMORY_MONGO=true` for a throwaway DB):

```
cd server
node scripts/e2eGame.mjs    # normal mode: auth -> hatch -> slots -> care -> live market -> WS push (23 assertions)
node scripts/e2eDuel.mjs    # battle mode: two generated wallets -> real devnet deposits -> WS fight -> on-chain settle, lamport-exact (37 assertions)
node scripts/duelSmoke.mjs  # contract-only: create/join/settle/cancel + rogue-authority rejection on devnet
node scripts/e2eCheck.mjs   # quick smoke: nonce/verify/me/hatch/search
```

Anchor program tests live in `tests/duel_escrow.ts` (run against devnet with `DUEL_AUTHORITY_KEYPAIR` set; 5 passing).

## Repo map

```
client/   React + Vite frontend (wallet-adapter, pixel habitats/sprites, duel UI)
server/   Express API + WebSocket game server
  src/duel/     battle engine (pure), runner (timers/forfeit), escrow client
  src/services/ CoinGecko client, pet/care engines, auth, push
  scripts/      e2e + smoke scripts
programs/duel-escrow/  Anchor escrow program (devnet)
docs/     PRD, architecture, game logic, design spec, submission checklist
```

## Credits

- Music: ["Flowerbed Fields [Loop]"](https://opengameart.org/content/flowerbed-fields-loop) by Zane Little, licensed CC0. Plays in a loop; the speaker button in the header toggles it.
- Market data by [CoinGecko](https://www.coingecko.com).
- Pixel art (pets + habitats) is generated in-code as SVG — no external sprite assets.
