// Polls battles in 'funding' state for deposit confirmation,
// then activates the duel via ws.activateDuel().
// Also cancels battles where the deposit window timed out.

import { Battle } from '../models/Battle.js';
import { config } from '../config.js';
import { waitForBothDeposits, sendCancel } from '../duel/escrow.js';
import { activateDuel } from '../ws.js';

const polling = new Set(); // matchIds currently being polled

export function startDepositPoller() {
  setInterval(checkPending, 5_000);
}

async function checkPending() {
  const pending = await Battle.find({
    status: 'funding',
    'wallets.b': { $ne: '' }  // joiner has joined, waiting for deposit confirmation
  }).catch(() => []);

  for (const battle of pending) {
    if (polling.has(battle.matchId)) continue;
    polling.add(battle.matchId);
    pollBattle(battle).finally(() => polling.delete(battle.matchId));
  }

  // Also cancel timed-out single-player lobbies (no joiner after depositTimeoutMs).
  const timedOut = await Battle.find({
    status: 'funding',
    'wallets.b': '',
    createdAt: { $lt: new Date(Date.now() - config.duel.depositTimeoutMs) }
  }).catch(() => []);

  for (const battle of timedOut) {
    try {
      const matchIdBytes = Buffer.from(battle.matchId, 'hex');
      const txSig = await sendCancel(battle.wallets.a, '', matchIdBytes);
      await Battle.findOneAndUpdate(
        { matchId: battle.matchId },
        { $set: { status: 'cancelled', cancelTxSig: txSig } }
      );
    } catch (err) {
      // Might not have been funded on-chain yet; just mark cancelled.
      await Battle.findOneAndUpdate(
        { matchId: battle.matchId },
        { $set: { status: 'cancelled' } }
      );
      console.warn('cancel timed-out battle', battle.matchId, err.message);
    }
  }
}

async function pollBattle(battle) {
  try {
    const confirmed = await waitForBothDeposits(
      battle.escrowAddress,
      config.duel.depositTimeoutMs
    );
    if (confirmed) {
      await activateDuel(battle);
    } else {
      // Timeout: refund.
      const matchIdBytes = Buffer.from(battle.matchId, 'hex');
      const txSig = await sendCancel(battle.wallets.a, battle.wallets.b, matchIdBytes).catch(e => { console.error('cancel failed:', e.message); return ''; });
      await Battle.findOneAndUpdate(
        { matchId: battle.matchId },
        { $set: { status: 'cancelled', cancelTxSig: txSig } }
      );
    }
  } catch (err) {
    console.error('pollBattle error', battle.matchId, err.message);
  }
}
