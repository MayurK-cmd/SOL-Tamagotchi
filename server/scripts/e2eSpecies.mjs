// Quick check: hatch several pets, confirm random species from the new four, rename works.
// Run while the server is up: node scripts/e2eSpecies.mjs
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

async function newSession() {
  const kp = nacl.sign.keyPair();
  const wallet = bs58Encode(kp.publicKey);
  const { message } = await (await fetch(`${BASE}/api/auth/nonce?wallet=${wallet}`)).json();
  const nonce = message.split(': ')[1];
  const sig = nacl.sign.detached(new TextEncoder().encode(message), kp.secretKey);
  const v = await fetch(`${BASE}/api/auth/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ wallet, nonce, signature: Buffer.from(sig).toString('base64') })
  });
  return v.headers.get('set-cookie').split(';')[0];
}

async function post(cookie, path, body) {
  return (await fetch(BASE + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body)
  })).json();
}

const seen = new Set();
for (let i = 0; i < 6; i++) {
  const cookie = await newSession();
  const h = await post(cookie, '/api/pets', { name: `Testy${i}` });
  if (h.error) { console.log('hatch error:', h.error); continue; }
  seen.add(h.pet.species);

  const r = await (await fetch(`${BASE}/api/pets/${h.pet.id}/name`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ name: 'Renamed' + i })
  })).json();
  console.log(`hatch ${i}: species=${h.pet.species} | rename -> ${r.error || r.pet.name}`);
}
console.log('species seen:', [...seen].sort().join(', '));
