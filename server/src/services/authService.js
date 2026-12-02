import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import nacl from 'tweetnacl';
import { config } from '../config.js';
import { Nonce } from '../models/Nonce.js';
import { User } from '../models/User.js';

const base64ToBytes = (s) => Uint8Array.from(Buffer.from(s, 'base64'));

export async function createNonce(wallet) {
  const nonce = crypto.randomBytes(16).toString('hex');
  await Nonce.deleteMany({ wallet: wallet.toLowerCase() });
  await Nonce.create({
    wallet: wallet.toLowerCase(),
    nonce,
    expiresAt: new Date(Date.now() + config.auth.nonceTtlMs)
  });
  return nonce;
}

export const signMessageText = (nonce) => `Sign in to Crypto Tamagotchi: ${nonce}`;

export async function verifyWallet({ wallet, nonce, signature }) {
  const record = await Nonce.findOneAndDelete({ nonce });
  if (!record) return { ok: false, error: 'Unknown or used nonce' };
  if (record.wallet !== wallet.toLowerCase()) return { ok: false, error: 'Wallet mismatch' };
  if (record.expiresAt < new Date()) return { ok: false, error: 'Nonce expired' };

  const valid = checkSignature(wallet, nonce, signature);
  if (!valid) return { ok: false, error: 'Bad signature' };

  const user = await User.findOneAndUpdate(
    { wallet: wallet.toLowerCase() },
    { $set: { lastLoginAt: new Date() }, $setOnInsert: { wallet: wallet.toLowerCase() } },
    { upsert: true, new: true }
  );
  const token = jwt.sign({ wallet: wallet.toLowerCase() }, config.jwtSecret, { expiresIn: '7d' });
  return { ok: true, user, token };
}

// Pure: is this base58 address + base64 signature valid for our message?
export function checkSignature(wallet, nonce, signature) {
  let pubkey;
  try {
    pubkey = bs58Decode(wallet);
  } catch {
    return false;
  }
  const message = new TextEncoder().encode(signMessageText(nonce));
  const sig = base64ToBytes(signature);
  return nacl.sign.detached.verify(message, sig, pubkey);
}

// Small base58 decoder (Solana addresses are base58).
function bs58Decode(str) {
  const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const map = {};
  for (let i = 0; i < ALPHABET.length; i++) map[ALPHABET[i]] = BigInt(i);
  let num = BigInt(0);
  for (const ch of str) {
    if (map[ch] === undefined) throw new Error('bad base58 char');
    num = num * 58n + map[ch];
  }
  let hex = num.toString(16).padStart(64, '0');
  return Uint8Array.from(Buffer.from(hex, 'hex'));
}
