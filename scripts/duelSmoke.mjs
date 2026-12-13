#!/usr/bin/env node
// Devnet smoke test: simulates a full 2-player duel end-to-end using
// two server keypairs (no browser wallet needed).
// Usage:
//   node scripts/duelSmoke.mjs
// Requires:
//   - DUEL_AUTHORITY_KEYPAIR in env (base58 secret key of server authority)
//   - DUEL_PROGRAM_ID in env (or defaults to config value)
//   - Two devnet keypairs with SOL (created fresh below, then airdropped)

import { Keypair, Connection, Transaction, LAMPORTS_PER_SOL, SystemProgram, PublicKey } from '@solana/web3.js';
import crypto from 'node:crypto';
import bs58 from 'bs58';

const RPC = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const PROGRAM_ID = new PublicKey(
  process.env.DUEL_PROGRAM_ID || 'CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY'
);
const conn = new Connection(RPC, 'confirmed');

function disc(name) {
  const { createHash } = crypto;
  return Buffer.from(createHash('sha256').update(`global:${name}`).digest()).slice(0, 8);
}

async function airdrop(kp, sol = 1) {
  const sig = await conn.requestAirdrop(kp.publicKey, sol * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig);
  console.log(`  Airdropped ${sol} SOL to ${kp.publicKey.toBase58().slice(0, 8)}…`);
}

async function sendTx(ixs, ...signers) {
  const { blockhash } = await conn.getLatestBlockhash();
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: signers[0].publicKey });
  for (const ix of ixs) tx.add(ix);
  tx.sign(...signers);
  const sig = await conn.sendRawTransaction(tx.serialize());
  await conn.confirmTransaction(sig, 'confirmed');
  return sig;
}

async function main() {
  console.log('\n=== Duel Smoke Test (devnet) ===\n');

  const creator = Keypair.generate();
  const joiner  = Keypair.generate();
  const treasury = Keypair.generate();

  // Authority from env or generate a new one (dev only).
  let authority;
  if (process.env.DUEL_AUTHORITY_KEYPAIR) {
    authority = Keypair.fromSecretKey(bs58.decode(process.env.DUEL_AUTHORITY_KEYPAIR));
    console.log('Using authority from env:', authority.publicKey.toBase58());
  } else {
    authority = Keypair.generate();
    console.log('Generated fresh authority (not saved):', authority.publicKey.toBase58());
  }

  console.log('Airdropping…');
  await Promise.all([
    airdrop(creator, 1),
    airdrop(joiner, 1),
    airdrop(authority, 0.5)
  ]);

  const matchId = crypto.randomBytes(16);
  const wager   = Math.round(0.01 * LAMPORTS_PER_SOL);

  const [pda] = await PublicKey.findProgramAddressSync(
    [Buffer.from('match'), creator.publicKey.toBuffer(), matchId],
    PROGRAM_ID
  );
  console.log('\nMatch PDA:', pda.toBase58());

  // 1. create_match
  console.log('\n1. create_match…');
  const createData = Buffer.alloc(8 + 8 + 16);
  disc('create_match').copy(createData, 0);
  createData.writeBigUInt64LE(BigInt(wager), 8);
  matchId.copy(createData, 16);

  await sendTx([{
    keys: [
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: creator.publicKey, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data: createData
  }], creator);
  console.log('  OK – creator deposited', wager / 1e9, 'SOL');

  // 2. join_match
  console.log('\n2. join_match…');
  await sendTx([{
    keys: [
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: joiner.publicKey, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data: disc('join_match')
  }], joiner);
  console.log('  OK – joiner deposited', wager / 1e9, 'SOL');

  // 3. settle (creator wins)
  console.log('\n3. settle (creator wins)…');
  const settleData = Buffer.alloc(8 + 32);
  disc('settle').copy(settleData, 0);
  creator.publicKey.toBuffer().copy(settleData, 8);

  const treasuryBalBefore = await conn.getBalance(treasury.publicKey);
  const creatorBalBefore  = await conn.getBalance(creator.publicKey);

  const settleSig = await sendTx([{
    keys: [
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: authority.publicKey, isSigner: true, isWritable: true },
      { pubkey: creator.publicKey, isSigner: false, isWritable: true },
      { pubkey: joiner.publicKey,  isSigner: false, isWritable: true },
      { pubkey: treasury.publicKey, isSigner: false, isWritable: true },
      { pubkey: creator.publicKey, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    programId: PROGRAM_ID,
    data: settleData
  }], authority);
  console.log('  settle tx:', settleSig);

  const treasuryBalAfter = await conn.getBalance(treasury.publicKey);
  const creatorBalAfter  = await conn.getBalance(creator.publicKey);

  const pool = wager * 2;
  const fee  = Math.floor(pool * 1500 / 10000);
  const pay  = pool - fee;

  console.log('  Treasury received:', treasuryBalAfter - treasuryBalBefore, 'lamports (expected', fee, ')');
  console.log('  Creator net change:', creatorBalAfter - creatorBalBefore, 'lamports (expected ≥', pay, ')');
  console.log('\n  Solscan:', `https://solscan.io/tx/${settleSig}?cluster=devnet`);

  if (treasuryBalAfter - treasuryBalBefore === fee) {
    console.log('\n✅ Smoke test PASSED');
  } else {
    console.log('\n⚠️  Treasury amount mismatch – check the program fee math');
    process.exit(1);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
