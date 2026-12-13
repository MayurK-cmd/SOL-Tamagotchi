// Duel runner: manages live duel sessions in memory.
// Bridges the pure engine with sockets, timers and DB persistence.
// All socket I/O happens in ws.js; runner only holds state and fires callbacks.

import { createDuel, applyMoves, buildSnapshot, isFinished } from './engine.js';
import { config } from '../config.js';
import { Battle } from '../models/Battle.js';
import { Pet } from '../models/Pet.js';

// active duels: matchId -> RunnerSession
const sessions = new Map();

export function getSession(matchId) {
  return sessions.get(matchId) || null;
}

export function allSessions() {
  return [...sessions.values()];
}

/**
 * Start a new duel session once both escrow deposits confirm.
 * petA = creator's Pet doc, petB = joiner's Pet doc.
 * onEvent(matchId, event) is called on every state change.
 * Returns the initial state.
 */
export async function startSession(matchId, petA, petB, onEvent) {
  const snapA = buildSnapshot(petA);
  const snapB = buildSnapshot(petB);
  const state = createDuel(snapA, snapB);

  const session = {
    matchId,
    state,
    wallets: { a: petA.owner, b: petB.owner },
    picks: { a: null, b: null },
    pickTimer: null,
    disconnectTimers: { a: null, b: null },
    connected: { a: true, b: true },
    onEvent
  };
  sessions.set(matchId, session);

  // Update Battle doc to active.
  await Battle.findOneAndUpdate(
    { matchId },
    { $set: { status: 'active', 'snapshots.a': snapA, 'snapshots.b': snapB } }
  );

  onEvent(matchId, { type: 'duel:state', state: publicState(session) });
  armPickTimer(session);
  return publicState(session);
}

/** Record a move from one player. */
export function submitMove(matchId, wallet, move) {
  const session = sessions.get(matchId);
  if (!session) return { ok: false, error: 'unknown_match' };
  if (session.state.status !== 'active') return { ok: false, error: 'not_active' };

  const side = sideFor(session, wallet);
  if (!side) return { ok: false, error: 'not_your_match' };
  if (session.picks[side] !== null) return { ok: false, error: 'already_picked' };

  session.picks[side] = move;

  // Both picked: resolve immediately.
  if (session.picks.a !== null && session.picks.b !== null) {
    clearTimeout(session.pickTimer);
    resolveRound(session);
  }
  return { ok: true };
}

/** Mark a player as disconnected; start their reconnect timer. */
export function playerDisconnected(matchId, wallet) {
  const session = sessions.get(matchId);
  if (!session) return;
  const side = sideFor(session, wallet);
  if (!side) return;
  session.connected[side] = false;

  session.disconnectTimers[side] = setTimeout(async () => {
    if (session.connected[side]) return; // reconnected in time
    await endSession(session, side === 'a' ? 'b' : 'a', 'forfeit');
  }, config.duel.reconnectWindowMs);
}

/** Mark a player as reconnected. */
export function playerReconnected(matchId, wallet) {
  const session = sessions.get(matchId);
  if (!session) return;
  const side = sideFor(session, wallet);
  if (!side) return;
  session.connected[side] = true;
  clearTimeout(session.disconnectTimers[side]);
  // Send them the current state.
  session.onEvent(matchId, { type: 'duel:state', state: publicState(session) });
}

// ─── Internals ────────────────────────────────────────────────────────────────

function sideFor(session, wallet) {
  // Wallets are canonical base58 (exact case) on both sides now.
  if (session.wallets.a === wallet) return 'a';
  if (session.wallets.b === wallet) return 'b';
  return null;
}

function armPickTimer(session) {
  clearTimeout(session.pickTimer);
  session.picks = { a: null, b: null };
  session.pickTimer = setTimeout(() => {
    // Timeout: missing picks default to strike.
    if (session.picks.a === null) session.picks.a = 'strike';
    if (session.picks.b === null) session.picks.b = 'strike';
    resolveRound(session);
  }, config.duel.pickTimerMs);
}

function resolveRound(session) {
  const { state: next, events } = applyMoves(
    session.state,
    session.picks.a,
    session.picks.b
  );
  session.state = next;

  session.onEvent(session.matchId, {
    type: 'duel:state',
    state: publicState(session),
    events
  });

  if (isFinished(next)) {
    const winnerSide = next.winner;
    endSession(session, winnerSide, next.status === 'draw' ? 'draw' : 'done');
  } else {
    armPickTimer(session);
  }
}

async function endSession(session, winnerSide, reason) {
  clearTimeout(session.pickTimer);
  clearTimeout(session.disconnectTimers.a);
  clearTimeout(session.disconnectTimers.b);

  const winnerWallet = winnerSide ? session.wallets[winnerSide] : null;

  session.state.status = reason === 'draw' ? 'draw' : 'done';
  session.state.winner = winnerSide;

  session.onEvent(session.matchId, {
    type: 'duel:end',
    result: { winner: winnerSide, winnerWallet, reason },
    state: publicState(session)
  });

  await Battle.findOneAndUpdate(
    { matchId: session.matchId },
    {
      $set: {
        status: reason === 'draw' ? 'draw' : 'done',
        winner: winnerWallet,
        endedAt: new Date(),
        'state.log': session.state.log
      }
    }
  );

  sessions.delete(session.matchId);
}

/** Strip internal fields before sending to clients. */
function publicState(session) {
  const s = session.state;
  return {
    matchId: session.matchId,
    round: s.round,
    maxRound: s.maxRound,
    status: s.status,
    winner: s.winner,
    players: s.players,
    log: s.log
  };
}
