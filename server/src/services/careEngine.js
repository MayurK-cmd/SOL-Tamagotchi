import { config } from '../config.js';
import { careLevel, stageFromCare } from './marketStats.js';

// Care loop rules (GAME_LOGIC section 3). Pure-ish helpers, unit tested.

// Decay needs over `minutes` with a drain multiplier. Returns a new needs object.
export function applyDecay(needs, minutes, drainMult = 1, coreMomentum = 50) {
  if (minutes <= 0) return { ...needs };
  const d = config.game.needDrainPerMin;
  const out = { ...needs };
  out.hunger = Math.max(0, (needs.hunger ?? 0) - d.hunger * minutes * drainMult);
  out.energy = Math.max(0, (needs.energy ?? 0) - d.energy * minutes * drainMult);
  out.hygiene = Math.max(0, (needs.hygiene ?? 0) - d.hygiene * minutes * drainMult);
  // Pumping core token cheers the pet up a little.
  const happinessAdj = 0.1 * ((coreMomentum - 50) / 10);
  out.happiness = Math.max(
    0,
    (needs.happiness ?? 0) - (d.happiness - happinessAdj) * minutes * drainMult
  );
  for (const k of ['hunger', 'energy', 'hygiene', 'happiness']) {
    out[k] = Math.max(0, Math.min(100, out[k]));
  }
  return out;
}

// Apply a task. pet: { needs, taskCooldowns, carePoints, stage, status, reviveFeeds, restingUntil }.
// stats: { taskBoostMultiplier } from petStats. Returns { pet fields..., result: {...} } copies.
export function applyTask(pet, taskName, stats = {}) {
  const task = config.game.tasks[taskName];
  if (!task) return { ok: false, error: `Unknown task ${taskName}` };

  const now = new Date();
  const cooldown = pet.taskCooldowns?.[taskName];
  if (cooldown && new Date(cooldown) > now) {
    return { ok: false, error: `Not yet - ${Math.ceil((new Date(cooldown) - now) / 60000)} min cooldown`, cooldownUntil: new Date(cooldown) };
  }

  const needs = { ...pet.needs };
  const carePoints = pet.carePoints ?? 0;
  const boost = stats.taskBoostMultiplier ?? 1;

  // Death / revive path: a dead pet can only be fed (3 feeds revive, GAME_LOGIC section 6).
  if (pet.status === 'dead') {
    if (taskName !== 'feed') return { ok: false, error: 'This pet has died - only feeding can revive it' };
    const feeds = (pet.reviveFeeds ?? 0) + 1;
    const revived = feeds >= config.game.reviveFeedsNeeded;
    return {
      ok: true,
      pet: {
        ...pet,
        reviveFeeds: revived ? 0 : feeds,
        status: revived ? 'alive' : 'dead',
        stage: revived ? 'baby' : pet.stage,
        carePoints: revived ? 0 : carePoints,
        taskCooldowns: { ...pet.taskCooldowns, [taskName]: new Date(now.getTime() + task.cooldownMin * 60000) },
        needsUpdatedAt: now,
        needsUpdatedAtNow: true
      },
      revived,
      careGained: 0
    };
  }

  // Egg needs the hatch task first.
  if (pet.stage === 'egg' && taskName !== 'hatch') {
    return { ok: false, error: 'Your pet is still an egg - hatch it first' };
  }
  if (pet.stage !== 'egg' && taskName === 'hatch') {
    return { ok: false, error: 'This pet has already hatched' };
  }

  for (const [need, amount] of Object.entries(task.effects)) {
    const gain = taskName === 'hatch' ? amount : amount * boost;
    needs[need] = Math.max(0, Math.min(100, (needs[need] ?? 0) + gain));
  }

  const newCare = carePoints + task.care;
  const restingUntil =
    taskName === 'rest' ? new Date(now.getTime() + (task.restMin || 10) * 60000) : pet.restingUntil;

  const updated = {
    ...pet,
    needs,
    carePoints: newCare,
    taskCooldowns: { ...pet.taskCooldowns, [taskName]: new Date(now.getTime() + task.cooldownMin * 60000) },
    restingUntil,
    needsUpdatedAt: now,
    needsUpdatedAtNow: true,
    stage: taskName === 'hatch' ? 'baby' : stageFromCare(pet.stage, newCare, true)
  };

  return { ok: true, pet: updated, careGained: task.care, hatched: taskName === 'hatch' };
}

// "While you were gone" (GAME_LOGIC section 3). minutes > 0.
export function offlineSummary(minutes, before, after, careGained, biggestMove) {
  return {
    minutes,
    needsLost: {
      hunger: Math.round((before.hunger ?? 0) - (after.hunger ?? 0)),
      energy: Math.round((before.energy ?? 0) - (after.energy ?? 0)),
      hygiene: Math.round((before.hygiene ?? 0) - (after.hygiene ?? 0)),
      happiness: Math.round((before.happiness ?? 0) - (after.happiness ?? 0))
    },
    careGained: Math.round(careGained * 10) / 10,
    biggestMove: biggestMove || null
  };
}

export { careLevel };
