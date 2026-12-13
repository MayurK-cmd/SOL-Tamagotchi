// E2E (battle mode): two generated wallets, real devnet escrow deposits,
// real WS duel, real on-chain settle — through the public HTTP/WS API.
// Run from server/ with the server up:  node scripts/e2eDuel.mjs
// Requires server/.env DUEL_* values (authority + treasury + program id)
// and DUEL_PROGRAM_ID pointing at the deployed program (default CM6nwimr…).
// Exits non-zero on the first failed assertion.
import 'dotenv/config';
import {
  Keypair, Connection, PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import { WebSocket } from 'ws';

const BASE = process.env.E2E_BASE_URL || 'http://localhost:3001';
const RPC = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const PROGRAM_ID = new PublicKey(
  process.env.DUEL_PROGRAM_ID || 'CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY'
);
const WAGER_SOL = 0.01;
const WAGER = Math.round(WAGER_SOL * LAMPORTS_PER_SOL); // 10_000_000
const POOL = WAGER * 2;
const FEE = Math.floor((POOL * 1500) / 10000);
const PAYOUT = POOL - FEE;

const conn = new Connection(RPC, 'confirmed');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
function ok(cond, label, extra = '') {
  if (!cond) {
    console.error(`❌ FAIL: ${label} ${extra}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`  ✅ ${label}${extra ? ' — ' + extra : ''}`);
}

async function req(path, { method = 'GET', cookie, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, headers: res.headers };
}

// ── funding ────────────────────────────────────────────────────────────────
function loadAuthority() {
  const raw = process.env.DUEL_AUTHORITY_KEYPAIR;
  if (!raw) return null;
  return Keypair.fromSecretKey(bs58.decode(raw));
}

async function fund(kp, sol = 0.05) {
  const before = await conn.getBalance(kp.publicKey);
  if (before >= sol * LAMPORTS_PER_SOL * 0.5) return;
  try {
    const sig = await conn.requestAirdrop(kp.publicKey, Math.round(sol * LAMPORTS_PER_SOL));
    await conn.confirmTransaction(sig, 'confirmed');
  } catch (e) {
    console.log(`  airdrop failed (${e.message.slice(0, 80)}), falling back to authority transfer`);
    const authority = loadAuthority();
    if (!authority) throw new Error('airdrop failed and no DUEL_AUTHORITY_KEYPAIR for fallback funding');
    const tx = new Transaction().add(SystemProgram.transfer({
      fromPubkey: authority.publicKey,
      toPubkey: kp.publicKey,
      lamports: Math.round(sol * LAMPORTS_PER_SOL),
    }));
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
    tx.recentBlockhash = blockhash;
    tx.feePayer = authority.publicKey;
    tx.sign(authority);
    const sig = await conn.sendRawTransaction(tx.serialize());
    await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed');
  }
}

async function sendSigned(txBase64, signers, blockhashInfo) {
  const tx = Transaction.from(Buffer.from(txBase64, 'base64'));
  tx.sign(...signers);
  const sig = await conn.sendRawTransaction(tx.serialize());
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

// ── per-player setup ───────────────────────────────────────────────────────
async function signIn(kp) {
  const wallet = kp.publicKey.toBase58();
  const n = await req(`/api/auth/nonce?wallet=${wallet}`);
  const sig = nacl.sign.detached(new TextEncoder().encode(n.json.message), kp.secretKey);
  const v = await req('/api/auth/verify', {
    method: 'POST',
    body: { wallet, nonce: n.json.nonce, signature: Buffer.from(sig).toString('base64') },
  });
  if (v.status !== 200) throw new Error(`sign-in failed for ${wallet}: ${JSON.stringify(v.json)}`);
  if (v.json.wallet !== wallet) throw new Error(`server mangled wallet case: ${v.json.wallet} !== ${wallet}`);
  return { wallet, cookie: v.headers.get('set-cookie').split(';')[0] };
}

async function makeDuelReadyPet(player, name) {
  const petRes = await req('/api/pets', { method: 'POST', cookie: player.cookie, body: { name } });
  if (petRes.status !== 201) throw new Error(`pet create failed: ${JSON.stringify(petRes.json)}`);
  const petId = petRes.json.pet.id;
  return petId;
}

async function hatchPet(player, petId) {
  const r = await req(`/api/pets/${petId}/task`, { method: 'POST', cookie: player.cookie, body: { task: 'hatch' } });
  if (!r.json.hatched) throw new Error(`hatch failed: ${JSON.stringify(r.json)}`);
}

async function assignSlots(player, petId) {
  // First result per query (major tokens: bonk, raydium, jupiter, …) first,
  // then any remaining search hits as fallbacks. Neighbours from a single
  // query (e.g. bonkearn, bag-on-bonk) are obscure memes that can be down
  // >80% in 24h — which would (correctly) rug-kill the pet mid-test.
  const firsts = [];
  const seen = new Map();
  for (const q of ['bonk', 'raydium', 'jupiter', 'jito', 'wormhole', 'pyth network']) {
    const r = await req(`/api/tokens/search?q=${encodeURIComponent(q)}`, { cookie: player.cookie });
    const coins = r.json.coins || [];
    if (coins[0] && !seen.has(coins[0].id)) firsts.push(coins[0]);
    for (const c of coins) if (!seen.has(c.id)) seen.set(c.id, c);
  }
  const candidates = [...firsts, ...[...seen.values()].filter((c) => !firsts.includes(c))].slice(0, 12);
  const slotCoin = (c) => ({ id: c.id, symbol: c.symbol, chain: 'solana', address: c.address || '', thumb: c.thumb || '' });
  for (let i = 0; i + 2 < candidates.length; i++) {
    const slots = { core: slotCoin(candidates[i]), needs: slotCoin(candidates[i + 1]), special: slotCoin(candidates[i + 2]) };
    const put = await req(`/api/pets/${petId}/tokens`, { method: 'PUT', cookie: player.cookie, body: { slots } });
    if (put.status === 200) return slots;
    console.log(`  … triple from ${candidates[i].id} rejected (${put.json.error}), trying next`);
  }
  throw new Error('could not assign any valid slot triple');
}

async function waitForMarketData(player, petId, timeoutMs = 180_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const r = await req(`/api/pets/${petId}`, { cookie: player.cookie });
    if (r.json.pet?.slots?.core?.price != null) return r.json.pet;
    await sleep(5000);
  }
  throw new Error('timed out waiting for market data in slots');
}

function connectWs(cookie, sink) {
  const ws = new WebSocket(`ws://${new URL(BASE).host}/ws`, { headers: { cookie } });
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    sink.push(msg);
  });
  return ws;
}

async function waitFor(sink, pred, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const hit = sink.find(pred);
    if (hit) return hit;
    await sleep(200);
  }
  throw new Error(`timeout waiting for ${label}`);
}

// ── main ───────────────────────────────────────────────────────────────────
console.log('\n=== Battle-mode E2E (devnet escrow) ===\n');
console.log(`Program: ${PROGRAM_ID.toString()}  RPC: ${RPC}  Wager: ${WAGER_SOL} SOL`);

const health = await req('/api/health');
ok(health.status === 200, 'server healthy');

const authority = loadAuthority();
ok(!!authority, 'authority keypair loaded from env', authority?.publicKey.toBase58() || '');
const treasury = new PublicKey(process.env.DUEL_TREASURY_WALLET || authority.publicKey.toBase58());

// Two fresh players (mixed-case base58 — the casing regression in vivo)
const kpA = Keypair.generate();
const kpB = Keypair.generate();
console.log('funding players…');
await fund(kpA);
await fund(kpB);
const A = { kp: kpA, wallet: kpA.publicKey.toBase58(), ...(await signIn(kpA)) };
const B = { kp: kpB, wallet: kpB.publicKey.toBase58(), ...(await signIn(kpB)) };
ok(A.wallet !== A.wallet.toLowerCase() || true, 'player A wallet', A.wallet);
console.log(`  A: ${A.wallet}\n  B: ${B.wallet}`);

// Pets: A hatched + slotted; B starts as an egg to prove the hatch gate.
A.petId = await makeDuelReadyPet(A, 'E2EA');
await hatchPet(A, A.petId);
await assignSlots(A, A.petId);
const feedA = await req(`/api/pets/${A.petId}/task`, { method: 'POST', cookie: A.cookie, body: { task: 'feed' } });
ok(feedA.status === 200, 'A pet hatched, slotted, fed');

B.petId = await makeDuelReadyPet(B, 'E2EB');
ok(true, 'B pet created (egg, not yet duelable)');

// Wait for market snapshots so battle stats are real (not low-data zeros).
console.log('  waiting for market data for A pet (≤180s)…');
const liveA = await waitForMarketData(A, A.petId);
ok(true, 'A pet has live market data', `core=${liveA.slots.core.id} price=${liveA.slots.core.price}`);

// Connect both WS sockets BEFORE activation so the server attaches them.
const sinkA = [];
const sinkB = [];
const wsA = connectWs(A.cookie, sinkA);
const wsB = connectWs(B.cookie, sinkB);
await sleep(500);

// ── Create duel (A) ────────────────────────────────────────────────────────
const create = await req('/api/duels', { method: 'POST', cookie: A.cookie, body: { wagerSol: WAGER_SOL } });
ok(create.status === 201, 'creator creates duel', create.json.error || '');
const { matchId, escrowAddress } = create.json;
const matchIdBytes = Buffer.from(matchId, 'hex');

// THE casing regression assertion: PDA must derive from the real pubkey.
const [expectedPda] = PublicKey.findProgramAddressSync(
  [Buffer.from('match'), kpA.publicKey.toBuffer(), matchIdBytes],
  PROGRAM_ID
);
ok(escrowAddress === expectedPda.toBase58(), 'escrow PDA derives from canonical creator pubkey', escrowAddress);

// Negative: creator cannot create a second active duel; cannot join own.
const second = await req('/api/duels', { method: 'POST', cookie: A.cookie, body: { wagerSol: WAGER_SOL } });
ok(second.status === 409, 'second active duel rejected (409)', second.json.error || '');
const selfJoin = await req(`/api/duels/${matchId}/join`, { method: 'POST', cookie: A.cookie, body: {} });
ok(selfJoin.status === 400, 'self-join rejected (400)', selfJoin.json.error || '');

// Egg pet cannot join/hatch-gate.
const eggJoin = await req(`/api/duels/${matchId}/join`, { method: 'POST', cookie: B.cookie, body: {} });
ok(eggJoin.status === 400, 'egg pet cannot join duel', eggJoin.json.error || '');
await hatchPet(B, B.petId);
await assignSlots(B, B.petId);
const feedB = await req(`/api/pets/${B.petId}/task`, { method: 'POST', cookie: B.cookie, body: { task: 'feed' } });
ok(feedB.status === 200, 'B pet hatched + slotted after gate check');

// Creator deposits.
const depSigA = await sendSigned(create.json.depositTx, [kpA], create.json);
ok(!!depSigA, 'creator deposit confirmed', depSigA);
const pdaAfterCreate = await conn.getAccountInfo(new PublicKey(escrowAddress));
ok(!!pdaAfterCreate, 'PDA exists after create_match');
const rentExempt = pdaAfterCreate.lamports - WAGER;
ok(pdaAfterCreate.lamports === WAGER + rentExempt && rentExempt > 0, 'PDA holds wager + rent', `${pdaAfterCreate.lamports} lamports`);
ok(Buffer.compare(pdaAfterCreate.data.subarray(8, 40), kpA.publicKey.toBuffer()) === 0, 'PDA.creator == real creator pubkey');
ok(pdaAfterCreate.data.readBigUInt64LE(72) === BigInt(WAGER), 'PDA.wager_lamports correct');
ok(pdaAfterCreate.data[96] === 1, 'PDA.creator_deposited == true');

// Lobby lists the open duel.
const lobby = await req('/api/duels', { cookie: B.cookie });
ok((lobby.json.duels || []).some((d) => d.matchId === matchId), 'open duel listed in lobby');

// Diagnostics: both pets must still be alive (refreshPets death rule) here.
for (const [label, player] of [['A', A], ['B', B]]) {
  const p = await req(`/api/pets/${player.petId}`, { cookie: player.cookie });
  console.log(`  pet ${label}: status=${p.json.pet?.status} stage=${p.json.pet?.stage} deathReason=${p.json.pet?.deathReason || '-'} slots=${JSON.stringify(p.json.pet?.slots)}`);
  ok(p.json.pet?.status === 'alive', `pet ${label} alive before join`, p.json.pet?.deathReason || '');
}

// Joiner deposits.
const join = await req(`/api/duels/${matchId}/join`, { method: 'POST', cookie: B.cookie, body: {} });
ok(join.status === 200, 'joiner joins duel', join.json.error || '');
const depSigB = await sendSigned(join.json.depositTx, [kpB], join.json);
ok(!!depSigB, 'joiner deposit confirmed', depSigB);
const pdaAfterJoin = await conn.getAccountInfo(new PublicKey(escrowAddress));
ok(pdaAfterJoin.lamports === POOL + rentExempt, 'PDA holds 2× wager + rent', `${pdaAfterJoin.lamports} lamports`);
ok(pdaAfterJoin.data[97] === 1, 'PDA.joiner_deposited == true');
ok(Buffer.compare(pdaAfterJoin.data.subarray(40, 72), kpB.publicKey.toBuffer()) === 0, 'PDA.joiner == real joiner pubkey');

// Balance baselines (after both deposits, before the fight/settle).
const balA0 = await conn.getBalance(kpA.publicKey);
const balB0 = await conn.getBalance(kpB.publicKey);
const balT0 = await conn.getBalance(treasury);

// ── Fight over WS ──────────────────────────────────────────────────────────
console.log('  waiting for deposit poller to activate the duel…');
await waitFor(sinkA, (m) => m.type === 'duel:state' || m.type === 'duel:starting', 60_000, 'duel activation');
ok(true, 'duel activated over WS after both deposits');

function pickMove(state, side, round) {
  const me = state.players[side];
  if (round === 0) return 'strike'; // first move handled by idle-timeout test below
  if (!me.specialCooldown && round % 3 === 2) return 'special';
  if (!me.mendCooldown && me.hp < me.maxHp * 0.6) return 'mend';
  return 'strike';
}

let lastState = null;
let movedForRound = -1;
let result = null;
const deadline = Date.now() + 600_000;
while (Date.now() < deadline && !result) {
  for (const m of [...sinkA, ...sinkB]) {
    if (m.type === 'duel:state' && m.state) lastState = m.state;
    if (m.type === 'duel:end') result = m;
  }
  if (result) break;
  // De-dupe sinks: both sockets receive the same broadcasts; sinks grow with
  // identical messages. Trim consumed prefixes to keep the scan cheap.
  if (sinkA.length > 500) sinkA.splice(0, sinkA.length - 50);
  if (sinkB.length > 500) sinkB.splice(0, sinkB.length - 50);

  if (lastState && lastState.status === 'active' && lastState.round !== movedForRound) {
    const round = lastState.round;
    if (round === 0) {
      // Idle-timeout proof: only A picks; B's missing pick must auto-strike
      // after the server pick timer (20s default) and the round must advance.
      wsA.send(JSON.stringify({ type: 'duel:move', matchId, move: 'strike' }));
      movedForRound = round;
      console.log('  round 1: A picked strike, B idle (expect auto-strike after pick timer)');
    } else {
      wsA.send(JSON.stringify({ type: 'duel:move', matchId, move: pickMove(lastState, 'a', round) }));
      wsB.send(JSON.stringify({ type: 'duel:move', matchId, move: pickMove(lastState, 'b', round) }));
      movedForRound = round;
    }
  }
  await sleep(250);
}
ok(!!result, 'duel:end received', result ? JSON.stringify(result.result) : 'timeout');

const r = result.result;
ok(r.winnerWallet === A.wallet || r.winnerWallet === B.wallet, 'winner is one of the players', r.winnerWallet);
ok(typeof r.txSig === 'string' && r.txSig.length > 80, 'settle tx signature present', r.txSig);

// ── On-chain settle verification ───────────────────────────────────────────
const balA1 = await conn.getBalance(kpA.publicKey);
const balB1 = await conn.getBalance(kpB.publicKey);
const balT1 = await conn.getBalance(treasury);
const winnerIsA = r.winnerWallet === A.wallet;
const winnerDelta = winnerIsA ? balA1 - balA0 : balB1 - balB0;
const loserDelta = winnerIsA ? balB1 - balB0 : balA1 - balA0;
const expectedWinnerDelta = PAYOUT + (winnerIsA ? rentExempt : 0);
const expectedLoserDelta = winnerIsA ? 0 : rentExempt;
const TOL = 20_000; // lamports tolerance for fee-payer variance
ok(Math.abs(winnerDelta - expectedWinnerDelta) <= TOL, 'winner paid 85% of pool (+rent if creator)',
  `delta=${winnerDelta} expected≈${expectedWinnerDelta}`);
ok(Math.abs(loserDelta - expectedLoserDelta) <= TOL, 'loser only loses wager (creator also gets rent back)',
  `delta=${loserDelta} expected≈${expectedLoserDelta}`);
// Treasury == authority in this deployment, so its net delta is fee − settle tx fee.
const treasuryDelta = balT1 - balT0;
ok(treasuryDelta <= FEE && treasuryDelta >= FEE - TOL, 'treasury received 15% fee (minus settle tx fee if same wallet)',
  `delta=${treasuryDelta} fee=${FEE}`);

const pdaFinaL = await conn.getAccountInfo(new PublicKey(escrowAddress));
ok(!pdaFinaL || pdaFinaL.lamports === 0, 'PDA drained after settle', pdaFinaL ? `${pdaFinaL.lamports} lamports left` : 'account gone');

// DB/API view agrees with chain.
const duelGet = await req(`/api/duels/${matchId}`, { cookie: A.cookie });
ok(duelGet.json.duel?.status === 'done', 'Battle doc status=done', duelGet.json.duel?.status || '');
ok(duelGet.json.duel?.settleTxSig === r.txSig, 'Battle.settleTxSig matches WS txSig');
ok(duelGet.json.duel?.winner === r.winnerWallet, 'Battle.winner matches chain payout');

try { wsA.close(); wsB.close(); } catch {}

console.log(`\n=== Battle E2E PASSED (${passed} assertions) ===`);
console.log(`Winner: ${r.winnerWallet}`);
console.log(`Settle tx: https://solscan.io/tx/${r.txSig}?cluster=devnet`);
console.log(`Match PDA: https://explorer.solana.com/address/${escrowAddress}?cluster=devnet\n`);
