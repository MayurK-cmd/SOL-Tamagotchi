# Deploy runbook — Token Tots (prod prep)

**Target:** one live URL for the Superteam submission (deadline Dec 15).
**Shape:** single Docker service — Express serves the built client (`SERVE_CLIENT=true`), `/api`, and `/ws` from one origin. No separate frontend host needed.

## What you need (accounts & secrets)

| Thing | Status / where it comes from |
|---|---|
| GitHub repo | ✅ `MayurK-cmd/SOL-Tamagotchi`, `main` pushed |
| Hosting account | ⬜ Create Render account (or Railway/Fly — same Dockerfile works). Free tier spins down after ~15 min idle: fine for testing, upgrade to a paid plan or add a keep-warm ping for demo day |
| MongoDB Atlas | ⬜ Cluster exists (URI in your local `server/.env`). From the host it must be reachable: **Atlas → Network Access → Add IP `0.0.0.0/0`** (demo) — connections from this dev machine failed the TLS handshake, which is exactly this whitelist issue. DB user/password from Atlas console |
| CoinGecko API key | ✅ in local `server/.env` → copy value into host env |
| Solana devnet authority | ✅ wallet `JCHv5QJq…1o9wVb` (~0.41 SOL at last check). Its base58 secret goes in host env as `DUEL_AUTHORITY_KEYPAIR`. Settle txs cost authority ~5,000 lamports each — 0.41 SOL covers ~80,000 settles. Top up from faucet if needed before judge traffic |
| `JWT_SECRET` | ⚠️ **Generate a fresh random one for prod** (`openssl rand -hex 32`). Your local `.env` still uses the public dev fallback — do not reuse it |

## Deploy (Render blueprint path, ~10 min)

1. Render dashboard → **New → Blueprint** → pick this repo (it reads `render.yaml`), or manually: **New → Web Service → Docker** with the repo + `./Dockerfile`.
2. Set the secret env vars (dashboard only, never commit):
   `MONGODB_URI`, `COINGECKO_API_KEY`, `DUEL_AUTHORITY_KEYPAIR`, `DUEL_TREASURY_WALLET` (= `JCHv5QJqh6wt2c2fQ6Ufemj7VfNfxmjjkychVz1o9wVb`), `JWT_SECRET` (fresh random).
   Non-secret vars are preset in `render.yaml`: `NODE_ENV=production`, `SERVE_CLIENT=true`, `SOLANA_RPC_URL=https://api.devnet.solana.com`, `DUEL_PROGRAM_ID=CM6nwimr…`, `COINGECKO_BASE_URL`.
3. Deploy. First build installs client+server deps and builds the Vite app (~3–5 min).
4. Note the assigned URL (`https://token-tots.onrender.com` or your service name), then set **`CLIENT_ORIGIN`** to exactly that origin and redeploy/restart once.
5. **Verify (5 checks):**
   - `GET /api/health` → `{"ok":true,"db":"connected"}` (if `db: disconnected`/deploy crash-loops on Mongo, it's the Atlas whitelist)
   - `/` loads the landing page; `hero-art.webp`, `demo.mp4` load (no 404s in network tab)
   - Phantom on **devnet**: connect → sign in → hatch a pet → assign SOL/BTC/ETH slots → feed
   - Duel: create 0.01 SOL duel, sign deposit, second wallet joins, fight to the end, Solscan settle link works
   - Pet page shows live CoinGecko prices (proves the API key works from the host)

## Notes & caveats

- **In-process state:** duel sessions, WS connections, and the in-memory caches live in the server process. A restart mid-duel loses the live fight (deposits stay in the escrow PDA and refund via `cancel` after the 10-min timeout). Keep restarts away from demo recording.
- **Free-tier sleep:** first request after idle takes ~30–60s to wake. Warm it up right before recording/sharing; a free uptime ping (e.g. UptimeRobot, every 5 min) keeps it awake.
- **Same-origin cookies:** `SERVE_CLIENT` single-origin means the JWT cookie needs no cross-site tweaks. If you later split frontend/backend hosts, `CLIENT_ORIGIN`, cookie `SameSite`, and the `/ws` host all need revisiting.
- **Logs:** Render logs show `Serving client from …` at boot plus per-minute `refreshPets`/`fetchMarkets` lines — healthy signs.
- **Rollback:** previous git commits redeploy instantly; the escrow program is already upgraded on devnet and independent of web deploys.

## Submission day (Dec 15)

1. Warm the service, run the 5 checks above.
2. Record the 3-min demo (script: `docs/SUBMISSION_CHECKLIST.md` §5) against the **live URL** with a real wallet.
3. Submit on Superteam Earn: repo link + live URL + video link.
4. Post on X tagging `@coingecko_api` and `@superteam`.
5. After submitting: rotate the devnet authority keypair (program upgrade + env swap) — it has been handled in local terminals during development.
