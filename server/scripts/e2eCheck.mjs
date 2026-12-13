// End-to-end test without a browser wallet: a fake keypair signs like Phantom would.
// Run while the server is up: node scripts/e2eCheck.mjs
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
console.log('wallet:', wallet);

// 1. nonce
const nRes = await fetch(`${BASE}/api/auth/nonce?wallet=${wallet}`);
const { message, nonce } = await nRes.json();
console.log('nonce:', nonce);

// 2. sign + verify
const sig = nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey);
const vRes = await fetch(`${BASE}/api/auth/verify`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ wallet, nonce, signature: Buffer.from(sig).toString('base64') })
});
const cookie = vRes.headers.get('set-cookie').split(';')[0];
console.log('verify:', (await vRes.json()).ok, '| cookie set');

// 3. /api/me (signed out vs in)
const me = await (await fetch(`${BASE}/api/me`, { headers: { cookie } })).json();
console.log('me:', JSON.stringify(me));

// 4. hatch (species is server-random: cat/dog/turtle/fox — send name only)
const pet = await (await fetch(`${BASE}/api/pets`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ name: 'Testy' })
})).json();
console.log('pet created:', pet.pet?.id, pet.error || '');

// 5. search tokens (live CoinGecko)
const search = await (await fetch(`${BASE}/api/tokens/search?q=bonk`, { headers: { cookie } })).json();
console.log('search first:', search.coins?.[0]?.id, search.error || '');

// 6. set tokens
const put = await (await fetch(`${BASE}/api/pets/${pet.pet.id}/tokens`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ tokens: [{ id: 'bonk', symbol: 'BONK' }, { id: 'jito', symbol: 'JTO' }] })
})).json();
console.log('tokens saved:', put.error || `${put.pet?.tokens?.length} tokens`);

// 7. run one refresh cycle through the running server's cron... we can't trigger it
// directly, so just report the pet page is ready.
const petPage = await (await fetch(`${BASE}/api/pets/${pet.pet.id}`, { headers: { cookie } })).json();
console.log('pet page tokens:', petPage.pet?.tokens?.map(t => `${t.symbol || t.id}${t.data ? ' (has data)' : ' (no data yet)'}`));
