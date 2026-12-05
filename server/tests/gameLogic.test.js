import { describe, it, expect } from 'vitest';
import { isStableHeuristic, warnings } from '../src/services/slotValidator.js';
import { ema, tokenStats, petStats, careLevel, stageFromCare } from '../src/services/marketStats.js';
import { applyDecay, applyTask } from '../src/services/careEngine.js';
import { config } from '../src/config.js';

describe('stablecoin checks', () => {
  it('rejects a labeled stable by heuristic (USDC)', () => {
    const usdc = { current_price: 1.0, price_change_percentage_24h: 0.02, high_24h: 1.001, low_24h: 0.999 };
    expect(isStableHeuristic(usdc)).toBe(true);
  });

  it('rejects an unlabeled stable by the heuristic', () => {
    const fake = { current_price: 0.995, price_change_percentage_24h: 0.1, high_24h: 0.997, low_24h: 0.993 };
    expect(isStableHeuristic(fake)).toBe(true);
  });

  it('allows a living token', () => {
    const memecoin = { current_price: 0.02, price_change_percentage_24h: 12, high_24h: 0.025, low_24h: 0.017 };
    expect(isStableHeuristic(memecoin)).toBe(false);
  });

  it('warns under $1 and on low volatility', () => {
    const cheap = { current_price: 0.5, high_24h: 0.51, low_24h: 0.49 };
    expect(warnings(cheap)).toHaveLength(2);
    const normal = { current_price: 2.5, high_24h: 2.9, low_24h: 2.1 };
    expect(warnings(normal)).toHaveLength(0);
  });
});

describe('stat pipeline', () => {
  it('ema moves a third of the way to the new value', () => {
    expect(ema(10, 0)).toBe(3); // 0.3*10 + 0.7*0
    expect(ema(10, ema(10, 0))).toBeCloseTo(5.1);
  });

  it('tokenStats: momentum follows 24h change, caps at 100', () => {
    expect(tokenStats({ change24h: 2 }).momentum).toBe(60);
    expect(tokenStats({ change24h: -10 }).momentum).toBe(0);
    expect(tokenStats({ change24h: 20 }).momentum).toBe(100);
  });

  it('tokenStats: strength scales with market cap', () => {
    expect(tokenStats({ marketCap: 1e6 }).strength).toBe(0);
    expect(tokenStats({ marketCap: 1e10 }).strength).toBe(50);
    expect(tokenStats({ marketCap: 1e14 }).strength).toBe(100);
  });

  it('tokenStats: vitality scales with liquidity, falls back to volume', () => {
    expect(tokenStats({ liquidity: 1e4 }).vitality).toBe(0);
    expect(tokenStats({ liquidity: 1e8 }).vitality).toBe(50);
    expect(tokenStats({ volume24h: 1e12 }).vitality).toBe(100);
  });

  it('tokenStats: activity from trade count, fallback volume/mcap ratio', () => {
    expect(tokenStats({ trades24h: 99 }).activity).toBe(20);
    expect(tokenStats({ volume24h: 1e8, marketCap: 1e8 }).activity).toBeCloseTo(27, 0);
  });

  it('petStats: strong core -> high HP and attack; drain mult from needs liquidity', () => {
    const core = tokenStats({ marketCap: 1e10, change24h: 4, liquidity: 1e8 });
    const needsSlot = tokenStats({ liquidity: 1e8 });
    const special = { ...tokenStats({ trades24h: 100, change24h: 6 }), range7dPct: 30 };
    const s = petStats(core, needsSlot, special);
    expect(s.maxHp).toBe(80);          // 60 + 0.4*50
    expect(s.attack).toBeCloseTo(31, 0);
    expect(s.defense).toBeCloseTo(10, 1); // 0.2 * 50
    expect(s.needDrainMultiplier).toBe(1); // 1.5 - 0.01*50
    expect(s.specialVariance).toBe(15); // 30/2
  });

  it('missing slots behave neutrally', () => {
    const s = petStats();
    expect(s.needDrainMultiplier).toBe(1.5);
    expect(s.maxHp).toBe(60);
  });
});

describe('care engine', () => {
  const full = { hunger: 100, energy: 100, hygiene: 100, happiness: 100 };

  it('drains needs per minute, hunger fastest', () => {
    const out = applyDecay(full, 10, 1, 50);
    expect(out.hunger).toBeCloseTo(95);
    expect(out.energy).toBeCloseTo(96.5);
    expect(out.hygiene).toBeCloseTo(98);
    expect(out.happiness).toBeCloseTo(97);
  });

  it('a pumping core token slows or even lifts the happiness drain (capped)', () => {
    const out = applyDecay(full, 10, 1, 100); // momentum 100 -> +0.5/min vs 0.3 drain
    expect(out.happiness).toBe(100);
    const mid = applyDecay(full, 10, 1, 60); // momentum 60 -> +0.1/min, net 0.2 drain
    expect(mid.happiness).toBeCloseTo(98, 5);
  });

  it('care level weights the four needs', () => {
    expect(careLevel(full)).toBe(100);
    expect(careLevel({ ...full, hunger: 0 })).toBe(70);
  });

  it('staging: egg, hatch, then care points', () => {
    expect(stageFromCare('egg', 0, false)).toBe('egg');
    expect(stageFromCare('egg', 200, true)).toBe('adult');
    expect(stageFromCare('baby', 30, true)).toBe('teen');
    expect(stageFromCare('teen', 100, true)).toBe('adult');
  });

  it('feed restores hunger with the task boost', () => {
    const pet = { needs: { ...full, hunger: 20 }, taskCooldowns: {}, carePoints: 0, stage: 'baby', status: 'alive' };
    const r = applyTask(pet, 'feed', { taskBoostMultiplier: 2 });
    expect(r.ok).toBe(true);
    expect(r.pet.needs.hunger).toBe(100); // 20 + 40*2 capped
    expect(r.pet.carePoints).toBe(2);
  });

  it('cooldown blocks a repeat task', () => {
    const soon = new Date(Date.now() + 10 * 60000);
    const pet = { needs: full, taskCooldowns: { feed: soon }, carePoints: 0, stage: 'baby', status: 'alive' };
    const r = applyTask(pet, 'feed');
    expect(r.ok).toBe(false);
  });

  it('an egg must hatch first', () => {
    const pet = { needs: full, taskCooldowns: {}, carePoints: 0, stage: 'egg', status: 'alive' };
    expect(applyTask(pet, 'feed').ok).toBe(false);
    const r = applyTask(pet, 'hatch');
    expect(r.ok).toBe(true);
    expect(r.pet.stage).toBe('baby');
  });

  it('a dead pet revives after 3 feeds', () => {
    const pet = { needs: full, taskCooldowns: {}, carePoints: 10, stage: 'adult', status: 'dead', reviveFeeds: 0 };
    const r1 = applyTask(pet, 'feed');
    expect(r1.pet.status).toBe('dead');
    const r2 = applyTask({ ...r1.pet, taskCooldowns: {} }, 'feed');
    const r3 = applyTask({ ...r2.pet, taskCooldowns: {} }, 'feed');
    expect(r3.revived).toBe(true);
    expect(r3.pet.status).toBe('alive');
    expect(r3.pet.stage).toBe('baby');
    expect(r3.pet.carePoints).toBe(0);
  });

  it('care points drive teen and adult stages after a task', () => {
    const pet = { needs: full, taskCooldowns: {}, carePoints: 29, stage: 'baby', status: 'alive' };
    const r = applyTask(pet, 'play'); // +2 care -> 31
    expect(r.pet.stage).toBe('teen');
  });
});
