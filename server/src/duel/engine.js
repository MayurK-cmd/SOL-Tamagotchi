// Duel engine – pure functions, no sockets, no DB, no randomness side effects.
// All game-math constants come from config.js under config.duel.
// RNG is passed in for testability (default: Math.random).

import { tokenStats, petStats, careLevel } from '../services/marketStats.js';
import { getToken } from '../services/liveStore.js';
import { config } from '../config.js';

// ─── Snapshot ────────────────────────────────────────────────────────────────

/**
 * Build a battle snapshot for one pet at duel-start time.
 * Reads liveStore; never calls CoinGecko.
 * Returns { maxHp, attack, defense, specialPower, specialVariance, careLevel, mood, name, species, stage }
 */
export function buildSnapshot(pet) {
  const slotStats = (slot) => {
    const token = pet.slots?.[slot];
    if (!token?.id) return {};
    const sm = getToken(token.id)?.smoothed || {};
    return tokenStats(sm);
  };

  const core    = slotStats('core');
  const needs   = slotStats('needs');
  const special = slotStats('special');

  const ps = petStats(core, needs, special);
  const care = careLevel(pet.needs);
  const chg = getToken(pet.slots?.core?.id)?.smoothed?.change24h ?? 0;
  const mood = chg > 2 ? 'happy' : chg < -2 ? 'sad' : 'calm';

  return {
    maxHp:          ps.maxHp,
    attack:         ps.attack,
    defense:        ps.defense,
    specialPower:   ps.specialPower,
    specialVariance: ps.specialVariance,
    careLevel:      care,
    mood,
    name:    pet.name,
    species: pet.species,
    stage:   pet.stage
  };
}

// ─── State ───────────────────────────────────────────────────────────────────

/**
 * Create initial duel state from two pet snapshots.
 * playerA = creator, playerB = joiner.
 * rng: () => number in [0,1) — for testability, defaults to Math.random.
 */
export function createDuel(snapshotA, snapshotB, rng = Math.random) {
  const initPlayer = (snap, id) => ({
    id,
    hp:                snap.maxHp,
    maxHp:             snap.maxHp,
    attack:            snap.attack,
    defense:           snap.defense,
    specialPower:      snap.specialPower,
    specialVariance:   snap.specialVariance,
    careLevel:         snap.careLevel,
    mood:              snap.mood,
    name:              snap.name,
    species:           snap.species,
    stage:             snap.stage,
    mendCooldown:      0, // rounds until mend is available again
    specialCooldown:   0  // rounds until special is available again
  });

  return {
    round:    0,
    maxRound: config.duel.roundCap,
    status:   'active',
    winner:   null,
    players: {
      a: initPlayer(snapshotA, 'a'),
      b: initPlayer(snapshotB, 'b')
    },
    log: []
  };
}

// ─── Move resolution ─────────────────────────────────────────────────────────

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const MOVES = ['strike', 'mend', 'special'];

/**
 * Resolve one round given both players' chosen moves.
 * Returns { state, events } — state is the mutated copy, events is the log entries.
 * rng: () => [0,1)
 */
export function applyMoves(state, moveA, moveB, rng = Math.random) {
  if (state.status !== 'active') return { state, events: [] };

  const cfg = config.duel;
  const s = deepCopy(state);
  s.round += 1;

  const pa = s.players.a;
  const pb = s.players.b;

  // Tick cooldowns at the START of the round (before this round's moves).
  pa.mendCooldown    = Math.max(0, pa.mendCooldown - 1);
  pa.specialCooldown = Math.max(0, pa.specialCooldown - 1);
  pb.mendCooldown    = Math.max(0, pb.mendCooldown - 1);
  pb.specialCooldown = Math.max(0, pb.specialCooldown - 1);

  // Sanitise moves: unknown or disallowed -> strike.
  const safeMove = (move, player) => {
    if (!MOVES.includes(move)) return 'strike';
    if (move === 'mend' && player.mendCooldown > 0) return 'strike';
    if (move === 'special' && player.specialCooldown > 0) return 'strike';
    return move;
  };

  const ma = safeMove(moveA, pa);
  const mb = safeMove(moveB, pb);

  const events = [];

  // Resolution order: mend first, then strike, then special.
  // Both mends apply first so a player can survive the round.
  for (const [player, move, opponent] of [
    [pa, ma, pb],
    [pb, mb, pa]
  ]) {
    if (move === 'mend') {
      const e = resolveMend(player, opponent, cfg, rng);
      events.push(e);
    }
  }
  for (const [player, move, opponent] of [
    [pa, ma, pb],
    [pb, mb, pa]
  ]) {
    if (move === 'strike') {
      const e = resolveStrike(player, opponent, cfg, rng);
      events.push(e);
    }
  }
  for (const [player, move, opponent] of [
    [pa, ma, pb],
    [pb, mb, pa]
  ]) {
    if (move === 'special') {
      const e = resolveSpecial(player, opponent, cfg, rng);
      events.push(e);
    }
  }

  s.log.push(...events);

  // Check end condition.
  s.status = 'active';
  s.winner = null;
  if (pa.hp <= 0 || pb.hp <= 0 || s.round >= s.maxRound) {
    Object.assign(s, determineWinner(s));
  }

  return { state: s, events };
}

function resolveStrike(attacker, defender, cfg, rng) {
  const care = careMult(attacker.careLevel);
  const mood = moodMult(attacker.mood);
  let dmg = (attacker.attack - defender.defense / 2) * care * mood;
  dmg = Math.max(cfg.minDamage, dmg);

  const crit = rng() < cfg.critChance;
  if (crit) dmg *= cfg.critMultiplier;

  defender.hp = Math.max(0, defender.hp - dmg);
  return { type: 'strike', by: attacker.id, dmg: Math.round(dmg * 10) / 10, crit };
}

function resolveMend(attacker, _defender, cfg, rng) {
  const care = careMult(attacker.careLevel);
  let heal = (cfg.mendBase + attacker.careLevel / 5) * care;
  attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
  attacker.mendCooldown = cfg.mendCooldown;
  return { type: 'mend', by: attacker.id, heal: Math.round(heal * 10) / 10 };
}

function resolveSpecial(attacker, defender, cfg, rng) {
  const care = careMult(attacker.careLevel);
  const swing = 1 + (rng() * 2 - 1) * (attacker.specialVariance / 100);
  let dmg = attacker.specialPower * swing * care;
  dmg = Math.max(cfg.minDamage, dmg);

  defender.hp = Math.max(0, defender.hp - dmg);
  attacker.specialCooldown = cfg.specialCooldown;
  return { type: 'special', by: attacker.id, dmg: Math.round(dmg * 10) / 10, swing: Math.round(swing * 100) / 100 };
}

function careMult(cl) {
  // 0.8..1.0
  return 0.8 + cl / 500;
}

function moodMult(mood) {
  if (mood === 'happy') return 1.05;
  if (mood === 'sad')   return 0.95;
  return 1.0;
}

// ─── End condition ────────────────────────────────────────────────────────────

export function isFinished(state) {
  return state.status !== 'active';
}

function determineWinner(state) {
  const pa = state.players.a;
  const pb = state.players.b;

  if (pa.hp <= 0 && pb.hp <= 0) return { status: 'draw', winner: null };
  if (pa.hp <= 0) return { status: 'done', winner: 'b' };
  if (pb.hp <= 0) return { status: 'done', winner: 'a' };

  // Round cap: higher HP fraction wins.
  const fracA = pa.hp / pa.maxHp;
  const fracB = pb.hp / pb.maxHp;
  if (Math.abs(fracA - fracB) < 0.001) return { status: 'draw', winner: null };
  return { status: 'done', winner: fracA > fracB ? 'a' : 'b' };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}
