// Server-side Solana escrow client.
// Builds unsigned deposit transactions for wallets to sign,
// and signs settle/cancel with the server authority keypair.
// DEVNET ONLY.

import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL
} from '@solana/web3.js';
import { config } from '../config.js';
import bs58 from 'bs58';

// Program ID from the deployed duel-escrow Anchor program.
const PROGRAM_ID = new PublicKey(config.duel.programId);

// Server authority keypair (from env DUEL_AUTHORITY_KEYPAIR, base58-encoded secret key).
let _authority = null;
function getAuthority() {
  if (_authority) return _authority;
  const raw = process.env.DUEL_AUTHORITY_KEYPAIR;
  if (!raw) throw new Error('DUEL_AUTHORITY_KEYPAIR not set');
  _authority = Keypair.fromSecretKey(bs58.decode(raw));
  return _authority;
}

function getConnection() {
  return new Connection(config.duel.rpcUrl || 'https://api.devnet.solana.com', 'confirmed');
}

function getTreasury() {
  if (!config.duel.treasuryWallet) throw new Error('DUEL_TREASURY_WALLET not set');
  return new PublicKey(config.duel.treasuryWallet);
}

// Send a signed tx and wait for confirmation before reporting success.
// Callers (ws settle path / deposit poller) must not mark a battle settled
// on-chain until the tx is actually confirmed.
async function sendAndConfirm(conn, tx, blockhash, lastValidBlockHeight) {
  const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
  await conn.confirmTransaction(
    { signature: sig, blockhash, lastValidBlockHeight },
    'confirmed'
  );
  return sig;
}

/** Derive the match PDA address from creator pubkey + match id bytes. */
export async function deriveMatchPda(creatorPubkey, matchIdBytes) {
  const [pda] = await PublicKey.findProgramAddressSync(
    [Buffer.from('match'), creatorPubkey.toBuffer(), Buffer.from(matchIdBytes)],
    PROGRAM_ID
  );
  return pda;
}

/**
 * Build a serialised (base64) unsigned transaction for the creator to sign.
 * Returns { tx: base64, pda: base58 }
 */
export async function buildCreateMatchTx(creatorWallet, wagerLamports, matchIdBytes) {
  const conn = getConnection();
  const creator = new PublicKey(creatorWallet);
  const pda = await deriveMatchPda(creator, matchIdBytes);

  // Build the instruction data manually (Anchor discriminator + args).
  // Discriminator for create_match: sha256("global:create_match")[0..8]
  const disc = anchorDiscriminator('create_match');
  const data = Buffer.alloc(8 + 8 + 16);
  disc.copy(data, 0);
  data.writeBigUInt64LE(BigInt(wagerLamports), 8);
  Buffer.from(matchIdBytes).copy(data, 16);

  const ix = {
    keys: [
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: creator, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data
  };

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: creator });
  tx.add(ix);

  return {
    tx: tx.serialize({ requireAllSignatures: false }).toString('base64'),
    pda: pda.toBase58(),
    blockhash,
    lastValidBlockHeight
  };
}

/**
 * Build an unsigned join_match transaction for the joiner to sign.
 */
export async function buildJoinMatchTx(creatorWallet, joinerWallet, matchIdBytes) {
  const conn = getConnection();
  const creator = new PublicKey(creatorWallet);
  const joiner  = new PublicKey(joinerWallet);
  const pda = await deriveMatchPda(creator, matchIdBytes);

  const disc = anchorDiscriminator('join_match');
  const data = disc;

  const ix = {
    keys: [
      { pubkey: pda,    isSigner: false, isWritable: true },
      { pubkey: joiner, isSigner: true,  isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data
  };

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: joiner });
  tx.add(ix);

  return {
    tx: tx.serialize({ requireAllSignatures: false }).toString('base64'),
    blockhash,
    lastValidBlockHeight
  };
}

/**
 * Sign and send a settle transaction as the server authority.
 * winnerWallet: base58 public key of the winner.
 * Returns the transaction signature.
 */
export async function sendSettle(creatorWallet, joinerWallet, matchIdBytes, winnerWallet) {
  const conn = getConnection();
  const authority = getAuthority();
  const creator  = new PublicKey(creatorWallet);
  const joiner   = new PublicKey(joinerWallet);
  const winner   = new PublicKey(winnerWallet);
  const treasury = getTreasury();
  const pda = await deriveMatchPda(creator, matchIdBytes);

  const disc = anchorDiscriminator('settle');
  const data = Buffer.alloc(8 + 32);
  disc.copy(data, 0);
  winner.toBuffer().copy(data, 8);

  const ix = {
    keys: [
      { pubkey: pda,       isSigner: false, isWritable: true },
      { pubkey: authority.publicKey, isSigner: true, isWritable: true },
      { pubkey: creator,   isSigner: false, isWritable: true },  // player_a
      { pubkey: joiner,    isSigner: false, isWritable: true },  // player_b
      { pubkey: treasury,  isSigner: false, isWritable: true },
      { pubkey: creator,   isSigner: false, isWritable: true },  // creator_refund
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data
  };

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: authority.publicKey });
  tx.add(ix);
  tx.sign(authority);

  return sendAndConfirm(conn, tx, blockhash, lastValidBlockHeight);
}

/**
 * Sign and send a cancel transaction.
 */
export async function sendCancel(creatorWallet, joinerWallet, matchIdBytes) {
  const conn = getConnection();
  const authority = getAuthority();
  const creator = new PublicKey(creatorWallet);
  const joiner  = new PublicKey(joinerWallet || creatorWallet); // default = creator if joiner never joined
  const pda = await deriveMatchPda(creator, matchIdBytes);

  const disc = anchorDiscriminator('cancel');
  const data = disc;

  const ix = {
    keys: [
      { pubkey: pda,       isSigner: false, isWritable: true },
      { pubkey: authority.publicKey, isSigner: true, isWritable: true },
      { pubkey: creator,   isSigner: false, isWritable: true }, // creator_refund
      { pubkey: joiner,    isSigner: false, isWritable: true }, // joiner_refund
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data
  };

  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: authority.publicKey });
  tx.add(ix);
  tx.sign(authority);

  return sendAndConfirm(conn, tx, blockhash, lastValidBlockHeight);
}

/**
 * Poll until the match PDA shows joiner_deposited = true, or timeout.
 * Returns true when both deposits confirmed, false on timeout.
 */
export async function waitForBothDeposits(pdaAddress, timeoutMs = config.duel.depositTimeoutMs) {
  const conn = getConnection();
  const pda = new PublicKey(pdaAddress);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const info = await conn.getAccountInfo(pda);
      if (info && info.data.length >= MatchPda.SIZE) {
        // joiner_deposited is at byte offset 8+32+32+8+16+1 = 97
        const joinerDeposited = info.data[97] === 1;
        if (joinerDeposited) return true;
      }
    } catch { /* retry */ }
    await sleep(2000);
  }
  return false;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

import crypto from 'node:crypto';

function anchorDiscriminator(name) {
  return Buffer.from(
    crypto.createHash('sha256').update(`global:${name}`).digest()
  ).slice(0, 8);
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// MatchPda.SIZE from the Rust program: 8+32+32+8+16+1+1+8+1 = 107
const MatchPda = { SIZE: 107 };
