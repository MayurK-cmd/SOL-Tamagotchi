import { describe, it, expect } from 'vitest';
import { PublicKey } from '@solana/web3.js';
import { deriveMatchPda } from '../src/duel/escrow.js';
import { config } from '../src/config.js';

// Regression guards for the duel escrow wiring:
//  - program id must be the deployed devnet program (CM6nwimr...)
//  - PDA derivation must use the exact-case base58 pubkey bytes.
//    (Lowercasing a Solana address changes the decoded bytes / throws.)

const PROGRAM_ID = 'CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY';
// Mixed-case address (contains uppercase letters whose lowercasing corrupts it).
const CREATOR = 'JCHv5QJqh6wt2c2fQ6Ufemj7VfNfxmjjkychVz1o9wVb';

describe('escrow wiring', () => {
  it('config points at the deployed devnet program', () => {
    expect(config.duel.programId).toBe(PROGRAM_ID);
  });

  it('lowercasing a real address does NOT round-trip (why casing bug was fatal)', () => {
    let roundTrips = false;
    try {
      const lowered = new PublicKey(CREATOR.toLowerCase());
      roundTrips = lowered.toBase58() === CREATOR;
    } catch {
      roundTrips = false; // throws — equally fatal for the old code path
    }
    expect(roundTrips).toBe(false);
    expect(new PublicKey(CREATOR).toBase58()).toBe(CREATOR);
  });

  it('deriveMatchPda matches manual derivation under the deployed program', async () => {
    const matchId = new Uint8Array(16).fill(9);
    const creator = new PublicKey(CREATOR);
    const [expected] = PublicKey.findProgramAddressSync(
      [Buffer.from('match'), creator.toBuffer(), Buffer.from(matchId)],
      new PublicKey(PROGRAM_ID)
    );
    const pda = await deriveMatchPda(creator, matchId);
    expect(pda.toBase58()).toBe(expected.toBase58());
  });
});
