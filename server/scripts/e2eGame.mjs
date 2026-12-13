// E2E (normal mode): auth -> hatch -> slots -> care -> live market -> WS push.
// Run while the server is up:  node scripts/e2eGame.mjs   (from server/)
// Base URL override: E2E_BASE_URL=http://localhost:3001
// Exits non-zero on the first failed assertion.
import { Keypair } from '@solana/web3.js';
import nacl from 'tweetnacl';
import { WebSocket } from 'ws';

const BASE = process.env.E2E_BASE_URL || 'http://localhost:3001';

let passed = 0;
function ok(cond, label, extra = '') {
  if (!cond) {
    console.error(`❌ FAIL: ${label} ${extra}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`  ✅ ${label}${extra ? ' — ' + extra : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function req(path, { method = 'GET', cookie, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, headers: res.headers };
}

async function signIn(kp) {
  const wallet = kp.publicKey.toBase58();
  const n = await req(`/api/auth/nonce?wallet=${wallet}`);
  ok(n.status === 200 && n.json.nonce && n.json.message, 'nonce issued', wallet);
  const sig = nacl.sign.detached(new TextEncoder().encode(n.json.message), kp.secretKey);
  const v = await req('/api/auth/verify', {
    method: 'POST',
    body: { wallet, nonce: n.json.nonce, signature: Buffer.from(sig).toString('base64') },
  });
  return { wallet, verify: v, cookie: v.headers.get('set-cookie')?.split(';')[0] };
}

console.log('\n=== Normal-mode E2E ===\n');

// 1. Health
const health = await req('/api/health');
ok(health.status === 200 && health.json.ok === true, 'health ok', `db=${health.json.db}`);

// 2. Auth with a fresh mixed-case wallet — canonical casing regression check
const kp = Keypair.generate();
const { wallet, verify, cookie } = await signIn(kp);
ok(verify.status === 200 && verify.json.ok === true, 'wallet sign-in verifies');
ok(verify.json.wallet === wallet, 'server stores canonical (exact-case) wallet', verify.json.wallet);
ok(!!cookie, 'session cookie issued');

// 2b. Nonce replay must be rejected
const n2 = await req(`/api/auth/nonce?wallet=${wallet}`);
const sig2 = nacl.sign.detached(new TextEncoder().encode(n2.json.message), kp.secretKey);
const v2 = await req('/api/auth/verify', {
  method: 'POST',
  body: { wallet, nonce: n2.json.nonce, signature: Buffer.from(sig2).toString('base64') },
});
const replay = await req('/api/auth/verify', {
  method: 'POST',
  body: { wallet, nonce: n2.json.nonce, signature: Buffer.from(sig2).toString('base64') },
});
ok(v2.status === 200, 'second sign-in works');
ok(replay.status === 401, 'replayed nonce rejected', `status=${replay.status}`);

const me = await req('/api/me', { cookie });
ok(me.json?.wallet === wallet, '/api/me returns canonical wallet');

// 3. Hatch (egg). Species is server-random now — send name only.
const hatchRes = await req('/api/pets', { method: 'POST', cookie, body: { name: 'E2ENormal' } });
ok(hatchRes.status === 201, 'pet created', hatchRes.json.error || '');
const pet = hatchRes.json.pet;
ok(pet.stage === 'egg', 'new pet is an egg');
ok(['cat', 'dog', 'turtle', 'fox'].includes(pet.species), 'species rolled from the set', pet.species);
const petId = pet.id;

const dup = await req('/api/pets', { method: 'POST', cookie, body: { name: 'Second' } });
ok(dup.status === 409, 'second living pet rejected (409)', dup.json.error || '');

// 4. Care before hatch rejected; hatch task opens the egg
const earlyFeed = await req(`/api/pets/${petId}/task`, { method: 'POST', cookie, body: { task: 'feed' } });
ok(earlyFeed.status === 400, 'feed before hatch rejected', earlyFeed.json.error || '');
const hatched = await req(`/api/pets/${petId}/task`, { method: 'POST', cookie, body: { task: 'hatch' } });
ok(hatched.json.hatched === true && hatched.json.pet.stage === 'baby', 'hatch task -> baby stage');

// 5. Token search (CoinGecko, unfiltered — majors + long-tail) + slot assignment
async function search(q) {
  const r = await req(`/api/tokens/search?q=${encodeURIComponent(q)}`, { cookie });
  return r.json.coins || [];
}
// First result per query (majors) first, then remaining hits as fallbacks —
// obscure same-query neighbours can be down >80%/24h and rug-kill the pet.
const firsts = [];
const seen = new Map();
for (const q of ['bonk', 'raydium', 'jupiter', 'jito', 'wormhole', 'pyth network']) {
  const coins = await search(q);
  if (coins[0] && !seen.has(coins[0].id)) firsts.push(coins[0]);
  for (const c of coins) if (!seen.has(c.id)) seen.set(c.id, c);
}
const candidates = [...firsts, ...[...seen.values()].filter((c) => !firsts.includes(c))].slice(0, 12);
ok(candidates.length >= 3, 'token search returned Solana-pool candidates', candidates.slice(0, 3).map((c) => c.id).join(','));

function slotCoin(c) {
  return { id: c.id, symbol: c.symbol, chain: 'solana', address: c.address || '', thumb: c.thumb || '' };
}
let assigned = null;
let assignWarnings = null;
outer: for (let i = 0; i + 2 < candidates.length; i++) {
  const slots = { core: slotCoin(candidates[i]), needs: slotCoin(candidates[i + 1]), special: slotCoin(candidates[i + 2]) };
  const put = await req(`/api/pets/${petId}/tokens`, { method: 'PUT', cookie, body: { slots } });
  if (put.status === 200) {
    assigned = slots;
    assignWarnings = put.json.warnings;
    break outer;
  }
  console.log(`  … candidate triple starting ${candidates[i].id} rejected: ${put.json.error}`);
}
ok(!!assigned, 'slots assigned (core/needs/special)', Object.values(assigned).map((s) => s.id).join(','));
console.log('  warnings:', JSON.stringify(assignWarnings || {}));

// 5b. Majors (SOL/BTC/ETH) must be assignable — no Solana-pool filter anymore
const majorsPut = await req(`/api/pets/${petId}/tokens`, {
  method: 'PUT',
  cookie,
  body: {
    slots: {
      core: { id: 'solana', symbol: 'SOL', chain: '', address: '', thumb: '' },
      needs: { id: 'bitcoin', symbol: 'BTC', chain: '', address: '', thumb: '' },
      special: { id: 'ethereum', symbol: 'ETH', chain: '', address: '', thumb: '' },
    },
  },
});
ok(majorsPut.status === 200, 'SOL/BTC/ETH assignable as food slots', majorsPut.json.error || '');
const restorePut = await req(`/api/pets/${petId}/tokens`, { method: 'PUT', cookie, body: { slots: assigned } });
ok(restorePut.status === 200, 'original slots restored', restorePut.json.error || '');

// 5c. Stablecoin must be rejected from CORE
const usdcSearch = await search('usd coin');
const stable = usdcSearch[0] || { id: 'usd-coin', symbol: 'USDC' };
const stablePut = await req(`/api/pets/${petId}/tokens`, {
  method: 'PUT',
  cookie,
  body: { slots: { ...assigned, core: slotCoin(stable) } },
});
ok(stablePut.status === 400, 'stablecoin in CORE rejected', stablePut.json.error || stable.id);

// 6. Care task + cooldown
const before = await req(`/api/pets/${petId}`, { cookie });
const hungerBefore = before.json.pet.needs.hunger;
const fed = await req(`/api/pets/${petId}/task`, { method: 'POST', cookie, body: { task: 'feed' } });
ok(fed.status === 200 && fed.json.pet.needs.hunger > hungerBefore, 'feed restores hunger', `${hungerBefore} -> ${fed.json.pet.needs.hunger}`);
const fedAgain = await req(`/api/pets/${petId}/task`, { method: 'POST', cookie, body: { task: 'feed' } });
ok(fedAgain.status === 400, 'feed cooldown enforced', fedAgain.json.error || '');

// 7. Wait for the 60s market fetcher to populate live slot prices
console.log('  waiting for market fetch (polls GET pet, up to 180s)…');
let live = null;
for (let i = 0; i < 36; i++) {
  await sleep(5000);
  const r = await req(`/api/pets/${petId}`, { cookie });
  live = r.json.pet;
  if (live?.slots?.core?.price != null) break;
}
ok(live?.slots?.core?.price != null, 'live market data flowing into slots', `core price=${live?.slots?.core?.price} mood=${live?.mood}`);
ok(live.stats && typeof live.stats.maxHp === 'number', 'pet stats computed', JSON.stringify(live.stats));

// 8. Rename
const renamed = await req(`/api/pets/${petId}/name`, { method: 'PUT', cookie, body: { name: 'RenamedE2E' } });
ok(renamed.json.pet?.name === 'RenamedE2E', 'rename works');

// 9. WS live push
console.log('  subscribing over WS, expecting a state frame within one tick…');
const ws = new WebSocket(`ws://${new URL(BASE).host}/ws`, { headers: { cookie } });
const gotState = await new Promise((resolve) => {
  const timer = setTimeout(() => resolve(null), 15000);
  ws.on('open', () => ws.send(JSON.stringify({ type: 'sub', petId })));
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    if (msg.type === 'state') {
      clearTimeout(timer);
      resolve(msg.pet);
    }
  });
  ws.on('error', () => { clearTimeout(timer); resolve(null); });
});
try { ws.close(); } catch {}
ok(!!gotState, 'WS state frame received', gotState ? `mood=${gotState.mood} careLevel=${gotState.careLevel}` : 'none');

console.log(`\n=== Normal-mode E2E PASSED (${passed} assertions) ===\n`);
