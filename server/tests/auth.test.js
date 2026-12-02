import { describe, it, expect } from 'vitest';
import nacl from 'tweetnacl';
import { checkSignature, signMessageText } from '../src/services/authService.js';

const b64 = (u8) => Buffer.from(u8).toString('base64');

// base58 encoder (simple, for test addresses).
function bs58Encode(bytes) {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let num = BigInt(0);
  for (const b of bytes) num = num * 256n + BigInt(b);
  let out = '';
  while (num > 0) {
    out = ALPHABET[Number(num % 58n)] + out;
    num /= 58n;
  }
  // leading zero bytes -> '1'
  for (const b of bytes) {
    if (b === 0) out = '1' + out;
    else break;
  }
  return out;
}

describe('wallet signature check', () => {
  it('accepts a real signature from the right wallet', () => {
    const keypair = nacl.sign.keyPair();
    const address = bs58Encode(keypair.publicKey);
    const nonce = 'abc123';
    const message = new TextEncoder().encode(signMessageText(nonce));
    const sig = nacl.sign.detached(message, keypair.secretKey);
    expect(checkSignature(address, nonce, b64(sig))).toBe(true);
  });

  it('rejects a signature from a different wallet', () => {
    const keypair = nacl.sign.keyPair();
    const other = nacl.sign.keyPair();
    const address = bs58Encode(other.publicKey);
    const nonce = 'abc123';
    const message = new TextEncoder().encode(signMessageText(nonce));
    const sig = nacl.sign.detached(message, keypair.secretKey);
    expect(checkSignature(address, nonce, b64(sig))).toBe(false);
  });

  it('rejects a wrong message (replayed nonce)', () => {
    const keypair = nacl.sign.keyPair();
    const address = bs58Encode(keypair.publicKey);
    const message = new TextEncoder().encode(signMessageText('other-nonce'));
    const sig = nacl.sign.detached(message, keypair.secretKey);
    expect(checkSignature(address, 'abc123', b64(sig))).toBe(false);
  });
});
