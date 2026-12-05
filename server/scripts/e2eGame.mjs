// E2E for the new game logic. Run while the server is up: node scripts/e2eGame.mjs
import nacl from 'tweetnacl';

const BASE = 'http://localhost:3001';

function bs58Encode(bytes) {
  const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let num = 0n;
  for (const b of bytes) num = num * 256n + BigInt(b);
  let out = '';
  while (num > 0) { out = A[Number(num % 58n)] + out; num /= 58n; }
  for (const b of bytes) { if (b === 0) out = '1' + out; else break; }
  return out;
}

const kp = nacl.sign.keyPair();
const wallet = bs58Encode(kp.publicKey);

const nRes = await fetch(`${BASE}/api/auth/nonce?wallet=${wallet}`);
const { message } = await nRes.json();
const nonce = message.split(': ')[1];
const sig = nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey);
const vRes = await fetch(`${BASE}/api/auth/verify`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ wallet, nonce, signature: Buffer.from(sig).toString('base64') })
});
const cookie = vRes.headers.get('set-cookie').split(';')[0];
console.log('1. signed in:', (await vRes.json()).ok);

// hatch (creates an egg)
const h = await (await fetch(`${BASE}/api/pets`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ name: 'Zappy', species: 'ghost' })
})).json();
const petId = h.pet?.id;
console.log('2. pet created (egg):', petId, '| stage:', h.pet?.stage);

// open the egg
const hatch = await (await fetch(`${BASE}/api/pets/${petId}/task`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ task: 'hatch' })
})).json();
console.log('3. hatched:', hatch.hatched, '| stage:', hatch.pet?.stage, '| careLevel:', hatch.pet?.careLevel);

// pick slots via search (valid ids)
const s1 = await (await fetch(`${BASE}/api/tokens/search?q=bonk`, { headers: { cookie } })).json();
const s2 = await (await fetch(`${BASE}/api/tokens/search?q=raydium`, { headers: { cookie } })).json();
const s3 = await (await fetch(`${BASE}/api/tokens/search?q=jupiter`, { headers: { cookie } })).json();
const slots = {
  core: { id: s1.coins[0].id, symbol: s1.coins[0].symbol, chain: 'solana', address: '', thumb: s1.coins[0].thumb || '' },
  needs: { id: s2.coins[0].id, symbol: s2.coins[0].symbol, chain: 'solana', address: '', thumb: s2.coins[0].thumb || '' },
  special: { id: s3.coins[0].id, symbol: s3.coins[0].symbol, chain: 'solana', address: '', thumb: s3.coins[0].thumb || '' }
};
const put = await (await fetch(`${BASE}/api/pets/${petId}/tokens`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ slots })
})).json();
console.log('4. slots saved:', put.error || Object.keys(slots).map(k => `${k}=${slots[k].id}`).join(', '), '| warnings:', JSON.stringify(put.warnings || {}));

// try to put a stablecoin in a slot (should be rejected)
const usdc = await (await fetch(`${BASE}/api/tokens/search?q=usd coin`, { headers: { cookie } })).json();
const stablePut = await (await fetch(`${BASE}/api/pets/${petId}/tokens`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ slots: { ...slots, core: { id: usdc.coins[0].id, symbol: usdc.coins[0].symbol, chain: 'solana', address: '', thumb: '' } } })
})).json();
console.log('5. stablecoin in CORE:', stablePut.error ? `REJECTED (${stablePut.error})` : 'ALLOWED (BAD)');

// do a care task
const feed = await (await fetch(`${BASE}/api/pets/${petId}/task`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ task: 'feed' })
})).json();
console.log('6. feed:', feed.error || `hunger -> ${feed.pet?.needs?.hunger}, care +${feed.careGained}, stage ${feed.pet?.stage}`);

// wait for market data + game ticks, then read the pet
console.log('7. waiting 75s for market fetch + ticks...');
await new Promise(r => setTimeout(r, 75000));
const live = await (await fetch(`${BASE}/api/pets/${petId}`, { headers: { cookie } })).json();
const p = live.pet;
console.log('8. live view:');
console.log('   mood:', p.mood, '| careLevel:', p.careLevel, '| health:', p.health);
console.log('   stats:', JSON.stringify(p.stats));
for (const k of ['core', 'needs', 'special']) {
  const s = p.slots[k];
  console.log(`   ${k}: ${s ? `${s.id} price=${s.price} chg24h=${s.change24h} momentum=${s.stats?.momentum?.toFixed(1)} vitality=${s.stats?.vitality?.toFixed(1)} activity=${s.stats?.activity?.toFixed(1)}` : 'empty'}`);
}
console.log('   needs:', JSON.stringify(p.needs));

// WebSocket push: expect a state frame within ~6s
console.log('9. testing ws push...');
const { WebSocket } = await import('ws');
const ws = new WebSocket(`ws://localhost:3001/ws`, { headers: { cookie } });
let gotState = false;
await new Promise((resolve) => {
  ws.on('open', () => ws.send(JSON.stringify({ type: 'sub', petId })));
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    if (msg.type === 'state') {
      gotState = true;
      console.log('10. ws state frame received: mood', msg.pet.mood, 'care', msg.pet.careLevel);
      ws.close();
      resolve();
    }
  });
  setTimeout(() => { if (!gotState) { console.log('10. NO ws state frame (BAD)'); ws.close(); resolve(); } }, 8000);
});
console.log('done');
