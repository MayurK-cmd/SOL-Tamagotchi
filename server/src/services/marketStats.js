import { config } from '../config.js';

// Market data -> pet stats pipeline (GAME_LOGIC section 2).
// Pure functions; unit test them.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ALPHA = () => config.game.emaAlpha;

// Exponential moving average. Pass the previous smoothed value (or latest to seed).
export function ema(latest, prevSmoothed) {
  if (typeof prevSmoothed !== 'number' || Number.isNaN(prevSmoothed)) return latest;
  const a = ALPHA();
  return a * latest + (1 - a) * prevSmoothed;
}

// Per-token stats from smoothed metrics, all clamped 0-100.
export function tokenStats(m) {
  const pc24h = m.change24h ?? 0;
  const momentum = clamp(50 + 5 * pc24h, 0, 100);
  const marketCap = Math.max(1, m.marketCap ?? 0);
  const strength = clamp(12.5 * (Math.log10(marketCap) - 6), 0, 100);
  const liquidity = Math.max(1, m.liquidity ?? m.volume24h ?? 0);
  const vitality = clamp(12.5 * (Math.log10(liquidity) - 4), 0, 100);
  const trades = m.trades24h ?? fallbackTrades(m);
  const activity = clamp(10 * Math.log10(trades + 1), 0, 100);
  return { momentum, strength, vitality, activity };
}

// volume/market_cap ratio * 500 when we have no trade count.
function fallbackTrades(m) {
  const vol = m.volume24h ?? 0;
  const cap = m.marketCap ?? 0;
  if (!vol || !cap) return 0;
  return (vol / cap) * 500;
}

// Pet-level stats from the three slot stat objects.
// core/needs/special: tokenStats output for each slot (missing slot -> zeros).
export function petStats(core = {}, needs = {}, special = {}) {
  const maxHp = 60 + 0.4 * (core.strength ?? 0);
  const attack = 5 + 0.3 * (core.momentum ?? 0) + 0.1 * (core.strength ?? 0);
  const defense = 0.2 * (core.vitality ?? 0);
  const needDrainMultiplier = 1.5 - 0.01 * (needs.vitality ?? 0);
  const taskBoostMultiplier = 0.5 + 0.01 * (needs.momentum ?? 0);
  const specialPower = 10 + 0.4 * (special.activity ?? 0) + 0.2 * (special.momentum ?? 0);
  const range7d = special.range7dPct ?? 0;
  const specialVariance = clamp(range7d / 2, 5, 40);
  return {
    maxHp: Math.round(maxHp),
    attack: Math.round(attack * 10) / 10,
    defense: Math.round(defense * 10) / 10,
    needDrainMultiplier,
    taskBoostMultiplier,
    specialPower: Math.round(specialPower * 10) / 10,
    specialVariance
  };
}

// Care level 0-100 from the four needs.
export function careLevel(needs = {}) {
  const w = config.game.careLevelWeights;
  const n = needs;
  return Math.round(
    clamp(
      w.hunger * (n.hunger ?? 0) +
        w.energy * (n.energy ?? 0) +
        w.hygiene * (n.hygiene ?? 0) +
        w.happiness * (n.happiness ?? 0),
      0,
      100
    )
  );
}

// Stage from care points (egg -> baby is the hatch task).
export function stageFromCare(stage, carePoints, hatched) {
  const s = config.game.careStages;
  if (stage === 'egg' && !hatched) return 'egg';
  if (carePoints >= s.adult) return 'adult';
  if (carePoints >= s.teen) return 'teen';
  return 'baby';
}
