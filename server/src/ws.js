import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { Pet } from './models/Pet.js';
import { Battle } from './models/Battle.js';
import {
  getSession, startSession, submitMove,
  playerDisconnected, playerReconnected, allSessions
} from './duel/runner.js';
import { buildSnapshot } from './duel/engine.js';
import { sendSettle, sendCancel, waitForBothDeposits } from './duel/escrow.js';

// ─── WebSocket push for pet state AND duel messages (single /ws endpoint).
// Protocol version: every duel message carries { v: 1, type: "..." }.
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Client → Server                                                         │
// ├─────────────────────┬───────────────────────────────────────────────────┤
// │ type                │ fields                                            │
// ├─────────────────────┼───────────────────────────────────────────────────┤
// │ ping                │ —                                                 │
// │ sub                 │ petId                                             │
// │ unsub               │ —                                                 │
// │ lobby:list          │ —  → server pushes lobby:state                   │
// │ duel:move           │ matchId, move ('strike'|'mend'|'special')        │
// └─────────────────────┴───────────────────────────────────────────────────┘
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │ Server → Client                                                         │
// ├─────────────────────┬───────────────────────────────────────────────────┤
// │ type                │ fields                                            │
// ├─────────────────────┼───────────────────────────────────────────────────┤
// │ pong                │ —                                                 │
// │ sub_ok              │ petId                                             │
// │ error               │ code                                              │
// │ state               │ pet (live pet view, existing format)              │
// │ lobby:state         │ duels []                                          │
// │ duel:state          │ state (round, hp, log …), events []               │
// │ duel:end            │ result { winner, winnerWallet, reason }, txSig    │
// └─────────────────────┴───────────────────────────────────────────────────┘

let wss = null;
const byPet  = new Map(); // petId  -> Set<ws>
const byMatch = new Map(); // matchId -> Set<ws>
const byWallet = new Map(); // wallet -> ws  (most recent connection per wallet)

function send(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

export function attachWs(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const cookie = req.headers.cookie || '';
    const m = /(?:^|;\s*)token=([^;]+)/.exec(cookie);
    let wallet = null;
    if (m) {
      try {
        wallet = jwt.verify(decodeURIComponent(m[1]), config.jwtSecret).wallet;
      } catch { /* unauthenticated */ }
    }
    ws._wallet = wallet;
    ws._petId  = null;
    ws._matchId = null;

    if (wallet) {
      byWallet.set(wallet, ws);
      // If the player has an active duel session, re-attach them.
      const activeDuelSession = findSessionForWallet(wallet);
      if (activeDuelSession) {
        ws._matchId = activeDuelSession.matchId;
        if (!byMatch.has(activeDuelSession.matchId)) byMatch.set(activeDuelSession.matchId, new Set());
        byMatch.get(activeDuelSession.matchId).add(ws);
        playerReconnected(activeDuelSession.matchId, wallet);
      }
    }

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      // ── Pet state subscription (existing protocol) ───────────────────────
      if (msg.type === 'ping') return send(ws, { type: 'pong' });

      if (msg.type === 'sub' && msg.petId && wallet) {
        Pet.findById(msg.petId).then(pet => {
          if (!pet || pet.owner !== wallet) return send(ws, { type: 'error', code: 'not_your_pet' });
          ws._petId = msg.petId;
          if (!byPet.has(msg.petId)) byPet.set(msg.petId, new Set());
          byPet.get(msg.petId).add(ws);
          send(ws, { type: 'sub_ok', petId: msg.petId });
        }).catch(() => send(ws, { type: 'error', code: 'pet_lookup_failed' }));
        return;
      }

      if (msg.type === 'unsub' && ws._petId) {
        const set = byPet.get(ws._petId);
        if (set) set.delete(ws);
        ws._petId = null;
        return;
      }

      // ── Duel messages (all require auth) ─────────────────────────────────
      if (!wallet) return send(ws, { type: 'error', code: 'unauthenticated' });

      if (msg.type === 'lobby:list') {
        Battle.find({ status: 'funding', 'wallets.b': '' })
          .sort({ createdAt: -1 }).limit(20)
          .then(duels => send(ws, { v: 1, type: 'lobby:state', duels: duels.map(lobbyEntry) }))
          .catch(() => send(ws, { type: 'error', code: 'lobby_failed' }));
        return;
      }

      if (msg.type === 'duel:move') {
        const { matchId, move } = msg;
        const result = submitMove(matchId, wallet, move);
        if (!result.ok) send(ws, { v: 1, type: 'error', code: result.error });
        return;
      }
    });

    ws.on('close', () => {
      // Pet sub cleanup.
      for (const set of byPet.values()) set.delete(ws);
      // Duel disconnect.
      if (ws._matchId) {
        const set = byMatch.get(ws._matchId);
        if (set) set.delete(ws);
        if (wallet) playerDisconnected(ws._matchId, wallet);
      }
      if (wallet && byWallet.get(wallet) === ws) byWallet.delete(wallet);
    });
  });

  return wss;
}

// ─── Duel event callback (called by runner) ───────────────────────────────────

/**
 * Called by runner.js for every state change.
 * Pushes the event to both players watching the match.
 * On duel:end, also sends the settle tx.
 */
export async function onDuelEvent(matchId, event) {
  const set = byMatch.get(matchId);

  if (event.type === 'duel:end') {
    const { result } = event;

    // Settle on-chain (draw = cancel, both refunded).
    let txSig = '';
    try {
      const battle = await Battle.findOne({ matchId });
      if (battle) {
        const matchIdBytes = Buffer.from(matchId, 'hex');
        if (result.reason === 'draw') {
          txSig = await sendCancel(battle.wallets.a, battle.wallets.b, matchIdBytes);
        } else if (result.winnerWallet) {
          txSig = await sendSettle(
            battle.wallets.a, battle.wallets.b, matchIdBytes, result.winnerWallet
          );
        }
        await Battle.findOneAndUpdate({ matchId }, { $set: { settleTxSig: txSig, status: 'done' } });
      }
    } catch (err) {
      console.error('settle/cancel failed:', err.message);
    }

    if (set) {
      for (const ws of set) {
        send(ws, { v: 1, type: 'duel:end', result: { ...result, txSig } });
      }
    }
    byMatch.delete(matchId);
    return;
  }

  if (set) {
    for (const ws of set) send(ws, { v: 1, ...event });
  }
}

// ─── Called externally when deposits confirm ─────────────────────────────────

/**
 * Wire up a new duel: attach watchers, start the runner session.
 * Called from the deposit-confirmation poller (started in routes/duels.js or index.js).
 */
export async function activateDuel(battle) {
  const matchId = battle.matchId;
  const petA = await Pet.findById(battle.petIds.a);
  const petB = await Pet.findById(battle.petIds.b);
  if (!petA || !petB) return;

  if (!byMatch.has(matchId)) byMatch.set(matchId, new Set());

  // Attach the two players' current sockets.
  for (const wallet of [battle.wallets.a, battle.wallets.b]) {
    const ws = byWallet.get(wallet);
    if (ws) {
      ws._matchId = matchId;
      byMatch.get(matchId).add(ws);
    }
  }

  await startSession(matchId, petA, petB, onDuelEvent);

  // Notify both players the duel is starting.
  const set = byMatch.get(matchId);
  if (set) {
    for (const ws of set) {
      send(ws, { v: 1, type: 'duel:starting', matchId });
    }
  }
}

// ─── Pet broadcast (existing) ─────────────────────────────────────────────────

export function broadcastPet(petId, payload) {
  const set = byPet.get(String(petId));
  if (!set) return;
  for (const ws of set) send(ws, payload);
}

export function watcherCount(petId) {
  return byPet.get(String(petId))?.size || 0;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function findSessionForWallet(wallet) {
  for (const s of allSessions()) {
    if (s.wallets.a === wallet || s.wallets.b === wallet) return s;
  }
  return null;
}

function lobbyEntry(battle) {
  return {
    matchId:       battle.matchId,
    wagerLamports: battle.wagerLamports,
    wagerSol:      battle.wagerLamports / 1e9,
    creatorWallet: battle.wallets.a,
    snapA:         battle.snapshots?.a ? {
      name:    battle.snapshots.a.name,
      species: battle.snapshots.a.species,
      stage:   battle.snapshots.a.stage
    } : null,
    createdAt: battle.createdAt
  };
}
