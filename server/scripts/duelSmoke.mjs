/**
 * Devnet smoke test for the duel-escrow Anchor program.
 * Tests: create_match, join_match, settle (winner gets 85%), cancel (pre-join).
 *
 * Requires DUEL_AUTHORITY_KEYPAIR in server/.env (base58 secret key of server authority).
 * Both player keypairs are funded from the deployer key set in SOLANA_KEYPAIR_PATH
 * or the default ~/.config/solana/id.json.
 *
 * Usage: node scripts/duelSmoke.mjs
 */

import 'dotenv/config';
import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  TransactionInstruction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction
} from '@solana/web3.js';
import bs58 from 'bs58';
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import { homedir } from 'os';

// ── config ────────────────────────────────────────────────────────────────────
const RPC_URL   = process.env.SOLANA_RPC_URL   || 'https://api.devnet.solana.com';
const PROGRAM_ID = new PublicKey(process.env.DUEL_PROGRAM_ID || 'CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY');
const WAGER_SOL = 0.01; // small wager for smoke test
const WAGER_LAMPORTS = BigInt(Math.floor(WAGER_SOL * LAMPORTS_PER_SOL));
const TREASURY_WALLET = new PublicKey(
  process.env.DUEL_TREASURY_WALLET || 'JCHv5QJqh6wt2c2fQ6Ufemj7VfNfxmjjkychVz1o9wVb'
);

function loadAuthority() {
  const raw = process.env.DUEL_AUTHORITY_KEYPAIR;
  if (raw) return Keypair.fromSecretKey(bs58.decode(raw));
  const keyPath = `${homedir()}/.config/solana/id.json`;
  return Keypair.fromSecretKey(Buffer.from(JSON.parse(readFileSync(keyPath, 'utf8'))));
}

// ── Anchor discriminator helpers ─────────────────────────────────────────────
import { createHash } from 'crypto';

function disc(name) {
  return Buffer.from(createHash('sha256').update(`global:${name}`).digest()).slice(0, 8);
}

// ── instruction builders ──────────────────────────────────────────────────────
function ixCreateMatch(matchPda, creator, matchIdBytes, wagerLamports) {
  const data = Buffer.alloc(8 + 8 + 16);
  disc('create_match').copy(data, 0);
  data.writeBigUInt64LE(wagerLamports, 8);
  Buffer.from(matchIdBytes).copy(data, 16);
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: matchPda, isSigner: false, isWritable: true },
      { pubkey: creator, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    data
  });
}

function ixJoinMatch(matchPda, joiner) {
  const data = disc('join_match');
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: matchPda, isSigner: false, isWritable: true },
      { pubkey: joiner, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    data
  });
}

function ixSettle(matchPda, authority, playerA, playerB, treasury, creatorRefund, winner) {
  const data = Buffer.alloc(8 + 32);
  disc('settle').copy(data, 0);
  winner.toBuffer().copy(data, 8);
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: matchPda, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: true },
      { pubkey: playerA, isSigner: false, isWritable: true },
      { pubkey: playerB, isSigner: false, isWritable: true },
      { pubkey: treasury, isSigner: false, isWritable: true },
      { pubkey: creatorRefund, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    data
  });
}

function ixCancel(matchPda, authority, creatorRefund, joinerRefund) {
  const data = disc('cancel');
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: matchPda, isSigner: false, isWritable: true },
      { pubkey: authority, isSigner: true, isWritable: true },
      { pubkey: creatorRefund, isSigner: false, isWritable: true },
      { pubkey: joinerRefund, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
    ],
    data
  });
}

function deriveMatchPda(creator, matchId) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('match'), creator.toBuffer(), Buffer.from(matchId)],
    PROGRAM_ID
  );
}

// ── helpers ────────────────────────────────────────────────────────────────────
async function getBalance(conn, pk) {
  return (await conn.getBalance(pk)) / LAMPORTS_PER_SOL;
}

function pass(msg) { console.log(`  ✅  ${msg}`); }
function fail(msg) { console.error(`  ❌  ${msg}`); process.exit(1); }

// ── main ───────────────────────────────────────────────────────────────────────
const conn = new Connection(RPC_URL, 'confirmed');
const authority = loadAuthority();
const funder = loadAuthority(); // same keypair funds players

console.log('\n── Duel-Escrow Devnet Smoke Test ─────────────────────────────');
console.log(`Program:   ${PROGRAM_ID.toString()}`);
console.log(`Authority: ${authority.publicKey.toString()}`);
console.log(`Treasury:  ${TREASURY_WALLET.toString()}`);
console.log(`Wager:     ${WAGER_SOL} SOL\n`);

// Check funder balance
const funderBal = await getBalance(conn, funder.publicKey);
console.log(`Funder balance: ${funderBal} SOL`);
if (funderBal < 0.1) fail('Funder has less than 0.1 SOL — fund it first at https://faucet.solana.com');

// Generate two player keypairs from random bytes
const playerA = Keypair.generate();
const playerB = Keypair.generate();
console.log(`Player A: ${playerA.publicKey.toString()}`);
console.log(`Player B: ${playerB.publicKey.toString()}\n`);

// Fund players with enough SOL
const fundAmount = 0.05 * LAMPORTS_PER_SOL;
console.log('Funding players...');
const fundTx = new Transaction();
fundTx.add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: playerA.publicKey, lamports: fundAmount }));
fundTx.add(SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: playerB.publicKey, lamports: fundAmount }));
await sendAndConfirmTransaction(conn, fundTx, [funder]);
pass('Players funded');

// ── TEST 1: create_match + join_match + settle ─────────────────────────────
console.log('\nTest 1: create + join + settle (player A wins)');
const matchId1 = new Uint8Array(16); randomBytes(16).copy(matchId1);
const [matchPda1] = deriveMatchPda(playerA.publicKey, matchId1);

const treasuryBefore = await getBalance(conn, TREASURY_WALLET);
const aBefore = await getBalance(conn, playerA.publicKey);

// create_match
const createTx = new Transaction();
createTx.add(ixCreateMatch(matchPda1, playerA.publicKey, matchId1, WAGER_LAMPORTS));
await sendAndConfirmTransaction(conn, createTx, [playerA]);
pass('create_match succeeded');

// join_match
const joinTx = new Transaction();
joinTx.add(ixJoinMatch(matchPda1, playerB.publicKey));
await sendAndConfirmTransaction(conn, joinTx, [playerB]);
pass('join_match succeeded');

// verify PDA holds 2 * wager
const pdaBal = await conn.getBalance(matchPda1);
const expectedEscrow = Number(WAGER_LAMPORTS) * 2;
if (pdaBal < expectedEscrow) fail(`PDA holds ${pdaBal} lamports, expected >= ${expectedEscrow}`);
pass(`PDA holds ${pdaBal / LAMPORTS_PER_SOL} SOL (2x wager + rent)`);

// settle: player A wins
const settleTx = new Transaction();
settleTx.add(ixSettle(matchPda1, authority.publicKey, playerA.publicKey, playerB.publicKey, TREASURY_WALLET, playerA.publicKey, playerA.publicKey));
await sendAndConfirmTransaction(conn, settleTx, [authority]);
pass('settle succeeded');

// verify payouts
const pool = Number(WAGER_LAMPORTS) * 2;
const expectedFee = Math.floor(pool * 1500 / 10000);
const expectedWinnerPayout = pool - expectedFee;

const aAfter = await getBalance(conn, playerA.publicKey);
const treasuryAfter = await getBalance(conn, TREASURY_WALLET);
const treasuryGain = Math.round((treasuryAfter - treasuryBefore) * LAMPORTS_PER_SOL);
const aGain = Math.round((aAfter - aBefore) * LAMPORTS_PER_SOL);

console.log(`  Treasury gained: ${treasuryGain} lamports (expected ~${expectedFee})`);
console.log(`  Player A net:    ${aGain} lamports (won ~${expectedWinnerPayout} + rent back, minus wager + tx fees)`);
if (treasuryGain < expectedFee * 0.8) fail('Treasury received less than 80% of expected fee');
pass('Treasury received ~15% fee');

// ── TEST 2: create_match then cancel (no joiner) ───────────────────────────
console.log('\nTest 2: create + cancel (no joiner)');
const matchId2 = new Uint8Array(16); randomBytes(16).copy(matchId2);
const [matchPda2] = deriveMatchPda(playerA.publicKey, matchId2);

const aBeforeCancel = await getBalance(conn, playerA.publicKey);

const createTx2 = new Transaction();
createTx2.add(ixCreateMatch(matchPda2, playerA.publicKey, matchId2, WAGER_LAMPORTS));
await sendAndConfirmTransaction(conn, createTx2, [playerA]);
pass('create_match for cancel test succeeded');

const cancelTx = new Transaction();
cancelTx.add(ixCancel(matchPda2, authority.publicKey, playerA.publicKey, playerA.publicKey));
await sendAndConfirmTransaction(conn, cancelTx, [authority]);
pass('cancel succeeded');

const aAfterCancel = await getBalance(conn, playerA.publicKey);
const aCancelNet = Math.round((aAfterCancel - aBeforeCancel) * LAMPORTS_PER_SOL);
console.log(`  Player A net on cancel: ${aCancelNet} lamports (should be ~0 minus tx fees + rent back)`);
if (aCancelNet < -50000) fail('Player A lost more than 0.00005 SOL on cancel (refund not working)');
pass('Wager refunded on cancel');

// ── TEST 3: rogue settle rejected + cancel of funded match rejected ──────
console.log('\nTest 3: rogue authority settle rejected (pinned authority)');
const matchId3 = new Uint8Array(16); randomBytes(16).copy(matchId3);
const [matchPda3] = deriveMatchPda(playerA.publicKey, matchId3);

const createTx3 = new Transaction();
createTx3.add(ixCreateMatch(matchPda3, playerA.publicKey, matchId3, WAGER_LAMPORTS));
await sendAndConfirmTransaction(conn, createTx3, [playerA]);

const joinTx3 = new Transaction();
joinTx3.add(ixJoinMatch(matchPda3, playerB.publicKey));
await sendAndConfirmTransaction(conn, joinTx3, [playerB]);
pass('create+join for rogue test succeeded');

// Rogue = playerA tries to settle as "authority". Pinned authority check
// in the program must reject this even though playerA signs.
const rogueTx = new Transaction();
rogueTx.add(ixSettle(matchPda3, playerA.publicKey, playerA.publicKey, playerB.publicKey, TREASURY_WALLET, playerA.publicKey, playerA.publicKey));
let rogueRejected = false;
try {
  await sendAndConfirmTransaction(conn, rogueTx, [playerA]);
} catch (e) {
  rogueRejected = true;
  console.log(`  rogue settle failed as expected: ${String(e.message).slice(0, 160)}`);
}
if (!rogueRejected) fail('ROGUE SETTLE SUCCEEDED — authority is NOT pinned on-chain');
pass('Rogue settle rejected — authority pinned ✅');

// Cancel of a fully-funded match before the 10-min timeout must also fail,
// even when signed by the real authority.
const earlyCancelTx = new Transaction();
earlyCancelTx.add(ixCancel(matchPda3, authority.publicKey, playerA.publicKey, playerB.publicKey));
let earlyCancelRejected = false;
try {
  await sendAndConfirmTransaction(conn, earlyCancelTx, [authority]);
} catch (e) {
  earlyCancelRejected = true;
  console.log(`  early cancel failed as expected: ${String(e.message).slice(0, 160)}`);
}
if (!earlyCancelRejected) fail('EARLY CANCEL OF FUNDED MATCH SUCCEEDED');
pass('Cancel of fully-funded match rejected before timeout ✅');

// Cleanup: settle properly (player B wins) so no funds stay locked.
const settleTx3 = new Transaction();
settleTx3.add(ixSettle(matchPda3, authority.publicKey, playerA.publicKey, playerB.publicKey, TREASURY_WALLET, playerA.publicKey, playerB.publicKey));
await sendAndConfirmTransaction(conn, settleTx3, [authority]);
pass('Cleanup settle (player B wins) succeeded');

console.log('\n── All smoke tests passed ✅ ─────────────────────────────────');
console.log(`Program on explorer: https://explorer.solana.com/address/${PROGRAM_ID.toString()}?cluster=devnet`);
