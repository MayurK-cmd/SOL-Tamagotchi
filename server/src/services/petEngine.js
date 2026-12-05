import { config } from '../config.js';

// Pure function. No DB, no fetch. Unit test this.
// pet: { xp, lastXpDate, ... } (from the model)
// snapshots: array, one per token in the pet's basket:
//   { change24h, volume24h, liquidity, prevVolume24h, prevLiquidity, volatility }
// Returns the new pet state.

export function computePetState(pet, snapshots) {
  const c = config.pet;
  const result = {
    mood: pet.mood || 'calm',
    health: pet.health ?? 100,
    xp: pet.xp ?? 0,
    stage: pet.stage || 'egg',
    dead: false,
    deathReason: null
  };

  if (!snapshots || snapshots.length === 0) return result; // nothing to eat yet

  // ---- Death first: any token -80% in 24h, or liquidity -90%. ----
  for (const s of snapshots) {
    if (s.change24h !== undefined && s.change24h <= c.death.change24h) {
      return dead(pet, result, `A token dropped ${s.change24h.toFixed(1)}% in 24h`);
    }
    if (s.liquidity !== undefined && s.prevLiquidity > 0) {
      const drop = ((s.liquidity - s.prevLiquidity) / s.prevLiquidity) * 100;
      if (drop <= c.death.liquidityDrop) {
        return dead(pet, result, `A token lost ${Math.abs(drop).toFixed(1)}% of its liquidity`);
      }
    }
  }

  // ---- Mood: equal-weight basket 24h change. ----
  const changes = snapshots.map((s) => s.change24h ?? 0);
  const basket = changes.reduce((a, b) => a + b, 0) / changes.length;
  if (basket > c.mood.happyAbove) result.mood = 'happy';
  else if (basket < c.mood.sadBelow) result.mood = 'sad';
  else result.mood = 'calm';

  // ---- Health: volume and liquidity movement. ----
  let score = 0;
  for (const s of snapshots) {
    // Volume change vs the previous snapshot.
    if (s.volume24h !== undefined && s.prevVolume24h > 0) {
      const vChange = ((s.volume24h - s.prevVolume24h) / s.prevVolume24h) * 100;
      score += clamp(vChange / 2, -25, 25); // +/-25 per token
    }
    // Liquidity change, when we have it.
    if (s.liquidity !== undefined && s.prevLiquidity > 0) {
      const lChange = ((s.liquidity - s.prevLiquidity) / s.prevLiquidity) * 100;
      score += clamp(lChange / 4, -12, 12);
    }
    // Volatility penalty.
    if (s.volatility > 5) score -= 5;
    else if (s.volatility > 2) score -= 2;
  }
  const target = clamp(50 + score / snapshots.length, 0, 100);
  const prev = pet.health ?? 100;
  // Close most of the gap each refresh so a bad hour shows right away.
  result.health = Math.round(clamp(prev + (target - prev) * 0.65, 0, 100));
  if (result.health < c.health.sickBelow) result.mood = 'sick';

  // ---- XP: grows through a good day, capped per day. Shrinks a little on a bad one. ----
  const today = new Date().toISOString().slice(0, 10);
  if (pet.lastXpDate !== today) result.xpToday = 0;
  else result.xpToday = pet.xpToday || 0;
  if (basket > 0) {
    const room = c.xp.capPerDay - result.xpToday;
    const gain = Math.min(c.xp.perRefresh, Math.max(0, room));
    result.xp += gain;
    result.xpToday += gain;
    result.lastXpDate = today;
  } else if (basket < -5) {
    result.xp = Math.max(0, result.xp - c.xp.badDayLoss);
    result.lastXpDate = today;
  }

  // ---- Stage from XP. ----
  let stage = c.stages[0].name;
  for (const st of c.stages) {
    if (result.xp >= st.min) stage = st.name;
  }
  result.stage = stage;

  return result;
}

function dead(pet, result, reason) {
  return { ...result, dead: true, deathReason: reason, status: 'dead', mood: 'sad' };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
