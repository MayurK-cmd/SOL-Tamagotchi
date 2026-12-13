import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import type { DuelEscrow } from "../target/types/duel_escrow";
import { PublicKey, Keypair, LAMPORTS_PER_SOL, SystemProgram, Transaction } from "@solana/web3.js";
import { expect } from "chai";
import crypto from "crypto";

// The program pins SERVER_AUTHORITY on-chain (JCHv5QJq...). Settle/cancel
// must be signed by that keypair, loaded here from DUEL_AUTHORITY_KEYPAIR
// (base58 secret key, same env var the server uses). The Anchor provider
// wallet (deployer) only pays fees / funds test accounts.
function bs58Decode(str: string): Uint8Array {
  const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  const map = new Map<string, bigint>();
  for (let i = 0; i < ALPHABET.length; i++) map.set(ALPHABET[i], BigInt(i));
  let num = BigInt(0);
  for (const ch of str) {
    const v = map.get(ch);
    if (v === undefined) throw new Error("bad base58 char");
    num = num * 58n + v;
  }
  const hex = num.toString(16).padStart(128, "0"); // 64-byte secret key
  return Uint8Array.from(Buffer.from(hex.slice(-128), "hex"));
}

function loadServerAuthority(): Keypair {
  const raw = process.env.DUEL_AUTHORITY_KEYPAIR;
  if (!raw) throw new Error("DUEL_AUTHORITY_KEYPAIR env var required (base58 secret key of pinned authority)");
  return Keypair.fromSecretKey(bs58Decode(raw.trim()));
}

describe("duel_escrow", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.DuelEscrow as Program<DuelEscrow>;

  const authority = loadServerAuthority(); // pinned on-chain SERVER_AUTHORITY
  const treasury  = Keypair.generate();
  const creator   = Keypair.generate();
  const joiner    = Keypair.generate();

  async function fundKeypair(kp: Keypair, sol: number) {
    try {
      const sig = await provider.connection.requestAirdrop(kp.publicKey, sol * LAMPORTS_PER_SOL);
      await provider.connection.confirmTransaction(sig);
    } catch {
      // Devnet faucet is rate-limited/disabled (410 Gone): fund from authority.
      const tx = new Transaction().add(SystemProgram.transfer({
        fromPubkey: authority.publicKey,
        toPubkey: kp.publicKey,
        lamports: sol * LAMPORTS_PER_SOL,
      }));
      await provider.sendAndConfirm(tx, [authority]);
    }
  }

  before(async () => {
    // 0.5 each: cumulative wagers across tests are 0.1 + 0.05 + 0.05 (+rent/fees).
    for (const kp of [creator, joiner]) {
      await fundKeypair(kp, 0.5);
    }
  });

  function makeMatchId(): [Buffer, Uint8Array] {
    const buf = crypto.randomBytes(16);
    return [buf, new Uint8Array(buf)];
  }

  async function getMatchPda(creatorKey: PublicKey, matchIdBytes: Buffer) {
    return PublicKey.findProgramAddressSync(
      [Buffer.from("match"), creatorKey.toBuffer(), matchIdBytes],
      program.programId
    );
  }

  it("create_match: escrows creator wager", async () => {
    const [matchIdBuf, matchIdArr] = makeMatchId();
    const wager = 0.1 * LAMPORTS_PER_SOL;
    const [pda] = await getMatchPda(creator.publicKey, matchIdBuf);

    const balBefore = await provider.connection.getBalance(creator.publicKey);

    await program.methods
      .createMatch(new anchor.BN(wager), Array.from(matchIdArr))
      .accounts({
        matchPda: pda,
        creator: creator.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([creator])
      .rpc();

    const balAfter = await provider.connection.getBalance(creator.publicKey);
    // Balance decreased by at least the wager.
    expect(balBefore - balAfter).to.be.gte(wager);

    const account = await program.account.matchPda.fetch(pda);
    expect(account.creatorDeposited).to.be.true;
    expect(account.joinerDeposited).to.be.false;
    expect(account.wagerLamports.toNumber()).to.eq(wager);
  });

  it("join_match: escrows joiner wager", async () => {
    const [matchIdBuf, matchIdArr] = makeMatchId();
    const wager = 0.05 * LAMPORTS_PER_SOL;
    const [pda] = await getMatchPda(creator.publicKey, matchIdBuf);

    await program.methods
      .createMatch(new anchor.BN(wager), Array.from(matchIdArr))
      .accounts({ matchPda: pda, creator: creator.publicKey, systemProgram: SystemProgram.programId })
      .signers([creator])
      .rpc();

    const joinerBalBefore = await provider.connection.getBalance(joiner.publicKey);

    await program.methods
      .joinMatch()
      .accounts({ matchPda: pda, joiner: joiner.publicKey, systemProgram: SystemProgram.programId })
      .signers([joiner])
      .rpc();

    const joinerBalAfter = await provider.connection.getBalance(joiner.publicKey);
    expect(joinerBalBefore - joinerBalAfter).to.be.gte(wager);

    const account = await program.account.matchPda.fetch(pda);
    expect(account.joinerDeposited).to.be.true;
  });

  it("settle: pays winner 85% and treasury 15%", async () => {
    const [matchIdBuf, matchIdArr] = makeMatchId();
    const wager = 0.1 * LAMPORTS_PER_SOL;
    const [pda] = await getMatchPda(creator.publicKey, matchIdBuf);

    await program.methods
      .createMatch(new anchor.BN(wager), Array.from(matchIdArr))
      .accounts({ matchPda: pda, creator: creator.publicKey, systemProgram: SystemProgram.programId })
      .signers([creator])
      .rpc();

    await program.methods
      .joinMatch()
      .accounts({ matchPda: pda, joiner: joiner.publicKey, systemProgram: SystemProgram.programId })
      .signers([joiner])
      .rpc();

    const pool = wager * 2;
    const expectedFee    = Math.floor(pool * 1500 / 10000);
    const expectedPayout = pool - expectedFee;

    const treasuryBalBefore = await provider.connection.getBalance(treasury.publicKey);
    const creatorBalBefore  = await provider.connection.getBalance(creator.publicKey);

    await program.methods
      .settle(creator.publicKey) // creator wins
      .accounts({
        matchPda: pda,
        authority: authority.publicKey,
        playerA: creator.publicKey,
        playerB: joiner.publicKey,
        treasury: treasury.publicKey,
        creatorRefund: creator.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority]) // pinned SERVER_AUTHORITY must sign
      .rpc();

    const treasuryBalAfter = await provider.connection.getBalance(treasury.publicKey);
    const creatorBalAfter  = await provider.connection.getBalance(creator.publicKey);

    expect(treasuryBalAfter - treasuryBalBefore).to.eq(expectedFee);
    // Creator received payout + rent refund, so their increase >= expectedPayout.
    expect(creatorBalAfter - creatorBalBefore).to.be.gte(expectedPayout - 10_000);
  });

  it("settle: only callable by authority (rejects another signer)", async () => {
    const rogue = Keypair.generate();
    await fundKeypair(rogue, 0.2);

    const [matchIdBuf, matchIdArr] = makeMatchId();
    const wager = 0.05 * LAMPORTS_PER_SOL;
    const [pda] = await getMatchPda(creator.publicKey, matchIdBuf);

    await program.methods
      .createMatch(new anchor.BN(wager), Array.from(matchIdArr))
      .accounts({ matchPda: pda, creator: creator.publicKey, systemProgram: SystemProgram.programId })
      .signers([creator])
      .rpc();

    await program.methods
      .joinMatch()
      .accounts({ matchPda: pda, joiner: joiner.publicKey, systemProgram: SystemProgram.programId })
      .signers([joiner])
      .rpc();

    // The program pins SERVER_AUTHORITY on-chain: a rogue signer posing as
    // "authority" must be rejected with UnauthorizedAuthority (6007).
    let rogueError: any = null;
    try {
      await program.methods
        .settle(creator.publicKey)
        .accounts({
          matchPda: pda,
          authority: rogue.publicKey,
          playerA: creator.publicKey,
          playerB: joiner.publicKey,
          treasury: treasury.publicKey,
          creatorRefund: creator.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([rogue])
        .rpc();
    } catch (e) {
      rogueError = e;
    }
    expect(rogueError, "rogue settle must be rejected").to.not.equal(null);
    const errText = String(rogueError?.message || rogueError);
    expect(errText).to.match(/6007|UnauthorizedAuthority|1777/);

    // Cleanup: settle properly with the pinned authority (joiner wins).
    await program.methods
      .settle(joiner.publicKey)
      .accounts({
        matchPda: pda,
        authority: authority.publicKey,
        playerA: creator.publicKey,
        playerB: joiner.publicKey,
        treasury: treasury.publicKey,
        creatorRefund: creator.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority])
      .rpc();
  });

  it("cancel: refunds before both deposit", async () => {
    const [matchIdBuf, matchIdArr] = makeMatchId();
    const wager = 0.05 * LAMPORTS_PER_SOL;
    const [pda] = await getMatchPda(creator.publicKey, matchIdBuf);

    await program.methods
      .createMatch(new anchor.BN(wager), Array.from(matchIdArr))
      .accounts({ matchPda: pda, creator: creator.publicKey, systemProgram: SystemProgram.programId })
      .signers([creator])
      .rpc();

    const creatorBalBefore = await provider.connection.getBalance(creator.publicKey);

    await program.methods
      .cancel()
      .accounts({
        matchPda: pda,
        authority: authority.publicKey,
        creatorRefund: creator.publicKey,
        joinerRefund: creator.publicKey, // no joiner yet
        systemProgram: SystemProgram.programId,
      })
      .signers([authority]) // pinned SERVER_AUTHORITY must sign
      .rpc();

    const creatorBalAfter = await provider.connection.getBalance(creator.publicKey);
    expect(creatorBalAfter).to.be.gte(creatorBalBefore + wager - 10_000); // got wager back (minus fees)
  });
});
