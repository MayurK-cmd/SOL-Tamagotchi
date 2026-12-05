import { describe, it, expect } from 'vitest';
import { computePetState } from '../src/services/petEngine.js';

const basePet = { xp: 10, mood: 'calm', health: 80, stage: 'egg', lastXpDate: null };

const snap = (over) => ({
  change24h: 0,
  volume24h: 1000,
  prevVolume24h: 1000,
  liquidity: 0,
  prevLiquidity: 0,
  volatility: 0,
  ...over
});

// Same "today" the engine sees, so per-day XP logic is deterministic.
const today = new Date().toISOString().slice(0, 10);

describe('petEngine', () => {
  it('no snapshots: nothing changes', () => {
    const out = computePetState(basePet, []);
    expect(out.mood).toBe('calm');
    expect(out.xp).toBe(10);
    expect(out.dead).toBe(false);
  });

  it('pump: happy mood, gains XP and stages up over a good day', () => {
    const out = computePetState(basePet, [snap({ change24h: 6, volume24h: 2000, prevVolume24h: 1000 })]);
    expect(out.mood).toBe('happy');
    expect(out.xp).toBe(12); // +2 per good refresh
    expect(out.xpToday).toBe(2);
    expect(out.stage).toBe('egg');
  });

  it('dump: sad mood, XP shrinks past -5%', () => {
    const out = computePetState(basePet, [snap({ change24h: -6, volume24h: 500, prevVolume24h: 1000 })]);
    expect(out.mood).toBe('sad');
    expect(out.xp).toBe(9); // 10 - 1
  });

  it('XP keeps growing through the day, up to the daily cap', () => {
    const later = { ...basePet, xp: 20, xpToday: 18, lastXpDate: today };
    const out = computePetState(later, [snap({ change24h: 6 })]);
    expect(out.xp).toBe(22); // 20 + 2 (room was 2)
    expect(out.xpToday).toBe(20);

    const capped = { ...basePet, xp: 40, xpToday: 20, lastXpDate: today };
    const out2 = computePetState(capped, [snap({ change24h: 6 })]);
    expect(out2.xp).toBe(40); // no room left today
  });

  it('XP resets its daily counter on a new day', () => {
    const yesterday = { ...basePet, xp: 20, xpToday: 20, lastXpDate: '2001-01-01' };
    const out = computePetState(yesterday, [snap({ change24h: 6 })]);
    expect(out.xpToday).toBe(2); // fresh day
  });

  it('low liquidity: health drops toward sick', () => {
    const out = computePetState({ ...basePet, health: 100 }, [
      snap({ change24h: 0, liquidity: 5000, prevLiquidity: 10000, volume24h: 100, prevVolume24h: 1000 })
    ]);
    expect(out.health).toBeLessThan(60);
    expect(out.dead).toBe(false);
  });

  it('rug: -80% in 24h kills the pet', () => {
    const out = computePetState(basePet, [snap({ change24h: -85 })]);
    expect(out.dead).toBe(true);
    expect(out.deathReason).toMatch(/dropped/);
  });

  it('liquidity drain: -90% kills the pet', () => {
    const out = computePetState(basePet, [snap({ liquidity: 10, prevLiquidity: 10000 })]);
    expect(out.dead).toBe(true);
    expect(out.deathReason).toMatch(/liquidity/);
  });

  it('thin data: unknown fields are treated as neutral, pet lives', () => {
    const out = computePetState(basePet, [snap({ change24h: undefined, volume24h: undefined, prevVolume24h: 0 })]);
    expect(out.dead).toBe(false);
    expect(['calm', 'happy', 'sad', 'sick']).toContain(out.mood);
  });

  it('equal basket: one up one down averages to calm', () => {
    const out = computePetState(basePet, [snap({ change24h: 6 }), snap({ change24h: -6 })]);
    expect(out.mood).toBe('calm');
  });

  it('XP cap: no second helping once the daily cap is hit', () => {
    const first = computePetState(basePet, [snap({ change24h: 6 })]);
    const second = computePetState({ ...basePet, xp: first.xp, xpToday: first.xpToday, lastXpDate: first.lastXpDate }, [snap({ change24h: 6 })]);
    expect(second.xp).toBe(first.xp + 2);
  });
});
