# Submission checklist — Superteam Earn "Long Tail" (deadline Dec 15, 2026)

Hackathon brief: https://superteam.fun/earn/hackathon/long-tail · Build window Dec 1–15 · Results Dec 22.
Project: CryptoTama (Consumer track) · Repo: github.com/MayurK-cmd/SOL-Tamagotchi · Program (devnet): `CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY`

## Verdict

**Submission-ready pending the four manual items in §1.** Core game (normal + battle + escrow) is implemented and end-to-end tested on devnet. Remaining work is deployment, the demo video, a real-wallet browser pass, and secret hygiene — not features.

---

## 1. Must do before submitting (manual / account actions)

- [ ] **Deploy live.** Single-service deploy now supported: `cd client && npm run build`, then host `server` with `SERVE_CLIENT=true`, env `CLIENT_ORIGIN=<deployed origin>`, real `MONGODB_URI` (Atlas), `JWT_SECRET` (real random value — see §4), `COINGECKO_API_KEY`, `SOLANA_RPC_URL=https://api.devnet.solana.com`, `DUEL_PROGRAM_ID`, `DUEL_AUTHORITY_KEYPAIR`, `DUEL_TREASURY_WALLET`. Verify: open the URL, `/api/health` → `db: connected`, connect Phantom (devnet), sign in, hatch a pet. (Render/Railway/Fly free tiers work; pick one with persistent WebSocket support — serverless hosts will break `/ws`.)
- [ ] **Rotate/set real secrets for production**: fresh `JWT_SECRET` (current `server/.env` still uses the public dev fallback `dev-secret-change-me` from `config.js`), confirm Atlas IP allowlist/network access works from the host (Atlas connection failed from the dev machine during testing — TLS/IP whitelist), top up the authority wallet (0.61 SOL after testing — enough for ~100k settle fees, but e2e re-runs withdraw 0.1 SOL/run via fallback funding; devnet faucet `requestAirdrop` now returns 410 Gone).
- [ ] **Record the 3-minute demo video** (script in §5), upload unlisted (YouTube/Loom), keep the link.
- [ ] **Real-wallet browser pass**: two Phantom profiles on devnet — sign in, hatch, assign slots, care tasks, create duel + sign deposit, join from second wallet, fight to completion, confirm the Solscan settle link opens. (Scripted e2e covers the same flows via generated keypairs; this pass covers the wallet-adapter UX specifically.)
- [ ] **Submit on Superteam Earn** with repo link + live URL + video link. Tag `@coingecko_api` and `@superteam` in the launch X post.

## 2. Repo / README requirements (from the brief)

- [x] Public GitHub repo, fresh build in the Dec window
- [x] README: setup steps, "How CoinGecko API is used", "How Solana is used", env table
- [x] `.env.example` committed (root + `server/.env.example`), no secrets in repo or git history (audited 2026-12-13: tracked files + all commits scanned — only hit is the dev-fallback JWT string, see §4)
- [x] CoinGecko attribution wherever market data appears (pet page, token picker, duel screens have `Attribution`; "Data provided by CoinGecko" linked)
- [x] 4 screenshots in README (`docs/screenshots/`: welcome, pet page, duel lobby, battle)
- [ ] Live URL in README title area once deployed (replace the localhost link)

## 3. Feature readiness

| Feature | Status |
|---|---|
| Wallet sign-in (nonce + signature, replay-proof) | ✅ tested (incl. canonical base58 casing regression) |
| Hatch → random species → hatch task | ✅ |
| Token slots CORE/NEEDS/SPECIAL, open CoinGecko search (SOL/BTC/ETH + long-tail; pool filter removed), stablecoin block, <$1/low-vol warnings | ✅ live CoinGecko verified |
| Care loop (needs decay, feed/play/clean/rest cooldowns, care-point aging, offline summary, revive ×3 feeds) | ✅ |
| Live pipeline: 60s markets + 15s onchain fetchers, EMA smoothing, 5s WS tick | ✅ |
| Health/mood/XP/death rules + at-risk warnings + Web Push | ✅ |
| Demo mode (Instant Adult, Simulate Rug, 60× clock) | ✅ (enable `DEMO_MODE=true` for judges) |
| Battle: escrow deposits before fight, simultaneous picks, cooldowns/crits, 30-round cap, disconnect forfeit, idle auto-strike | ✅ e2e lamport-exact |
| On-chain settle 85/15 with pinned authority (rogue settles revert 6007) | ✅ upgraded program `CM6nwimr…`, slot 532637197 |
| Battle UI matches normal-mode design system (habitats, sprites, LCD meters, panels) | ✅ aligned this pass; no battle spec existed in DESIGN.md (arena was listed "coming soon") — screens now follow its patterns |
| Leaderboard, share cards (PNG), graves page | ❌ stretch, not built — not required by brief; do not claim in submission |
| Bot fallback (`DUEL_BOT_FALLBACK`) | ⚠️ flag exists, `LocalBot` is still a stub and is **not wired** into matchmaking — don't advertise it |
| 24h price-duel (original PRD battles) | superseded by real-time duels per GAME_LOGIC.md |

## 4. Security / secrets hygiene

- [x] `.env` gitignored; `target/` gitignored (contains program keypair files — never commit); secret-printing helper `getAuthorityKey.mjs` deleted
- [ ] Set a **real random `JWT_SECRET`** for the deployed server (your current `.env` value equals the public fallback string in `config.js`)
- [ ] **Rotate the devnet authority keypair after the hackathon** (it was echoed once in a terminal during setup; rotation = new keypair + program upgrade with the CHEX deployer key + env update). Treasury == authority wallet currently — consider separating before any mainnet thought.
- [ ] Keep `DUEL_AUTHORITY_KEYPAIR` only in host env vars; never in the repo, screenshots, or video.

## 5. Demo video script (3:00 max)

0:00 Problem + idea: a Tamagotchi that eats real tokens. 0:30 Connect wallet (devnet), sign in, hatch (random species reveal). 1:00 Pick BONK/RAY/JUP slots — point at live CoinGecko prices, warnings, stablecoin rejection flash. 1:30 Care loop: feed/play, needs recover, stage/XP. 2:00 Duel: create 0.01 SOL duel, sign deposit (show PDA deposit), second wallet joins, fight 2–3 rounds (Strike/Mend/Special with cooldowns), result screen → Solscan settle tx (85/15 split). 2:40 How it works: CoinGecko endpoints driving stats; Solana wallet auth + Anchor escrow with pinned authority; trust note (devnet, trusted settler). 2:55 Close: repo + live URL.

## 6. Pre-submit test runbook (all should pass)

```
cd server && npm test                                   # 64 unit tests
node scripts/duelSmoke.mjs                              # contract-only devnet smoke (from server/)
# boot: USE_IN_MEMORY_MONGO=true npm run dev (server/)
node scripts/e2eGame.mjs                                # normal mode, 23 assertions
node scripts/e2eDuel.mjs                                # battle mode, 37 assertions (needs funded authority)
cd ../client && npm run build                           # production build
# Anchor TS tests (devnet): see tests/duel_escrow.ts — 5 passing via ts-mocha;
# `anchor build/test` IDL generation is broken by CLI 1.2.2 vs anchor-lang 0.29 skew
# (the .so builds and deploys fine; regenerate/patch target/idl/duel_escrow.json address if needed)
```

Known flake to watch: twice during testing a freshly slotted pet was found dead ("No living pet" on duel create) right after a minutely `refreshPets` boundary, despite majors measuring nowhere near −80% 24h at check time. Prime suspect is the refresh death rule on a transient bad print; diagnostics (pet status/deathReason before join) are now in `e2eDuel.mjs`. If it recurs in the demo, the revive-by-feeding flow covers it narratively — but investigate if time permits (`server/src/jobs/refreshPets.js` + `petEngine.js` death branch).

## 7. Post-submission / nice-to-haves

- [ ] Leaderboard + share-card PNGs, graves page (PRD stretch list)
- [ ] Wire `LocalBot` into queue-timeout matchmaking or remove the flag
- [ ] Fix Anchor toolchain skew (upgrade program to anchor-lang 1.x or pin CLI 0.29 via AVM) so `anchor build` generates IDLs again
- [ ] Food-card symbol wrapping ("BONK" letters wrap vertically in the side column — visible in `docs/screenshots/pet-page.png`)
- [ ] Retake README screenshots with a real wallet connected (current shots use a scripted session; the nav shows "Select Wallet" and the battle shot labels both pets "(opponent)")
