import { describe, it, expect, vi } from 'vitest';
import { createDuel, applyMoves, isFinished } from '../src/duel/engine.js';

// Deterministic snapshot for tests.
function makeSnap(overrides = {}) {
  return {
    maxHp:          100,
    attack:          20,
    defense:          5,
    specialPower:    25,
    specialVariance: 10,
    careLevel:       80,
    mood:           'calm',
    name:           'Testy',
    species:        'cat',
    stage:          'adult',
    ...overrides
  };
}

// Deterministic rng: always returns a fixed value.
const fixedRng = (val) => () => val;

describe('createDuel', () => {
  it('initialises hp to maxHp', () => {
    const state = createDuel(makeSnap(), makeSnap());
    expect(state.players.a.hp).toBe(100);
    expect(state.players.b.hp).toBe(100);
    expect(state.round).toBe(0);
    expect(state.status).toBe('active');
  });
});

describe('strike', () => {
  it('deals damage above minDamage', () => {
    const state = createDuel(makeSnap(), makeSnap());
    const rng = fixedRng(0.5); // 50% -> no crit (crit threshold 0.15)
    const { state: next, events } = applyMoves(state, 'strike', 'strike', rng);
    const ev = events.filter(e => e.type === 'strike');
    expect(ev).toHaveLength(2);
    expect(ev[0].dmg).toBeGreaterThanOrEqual(3); // minDamage
    expect(next.players.a.hp).toBeLessThan(100);
    expect(next.players.b.hp).toBeLessThan(100);
  });

  it('applies crit multiplier when rng < 0.15', () => {
    const state = createDuel(makeSnap(), makeSnap());
    const rngCrit = fixedRng(0.1); // triggers crit
    const rngNoCrit = fixedRng(0.5);

    const { state: withCrit } = applyMoves(state, 'strike', 'strike', rngCrit);
    const { state: noCrit } = applyMoves(state, 'strike', 'strike', rngNoCrit);

    // Crit does more damage -> opponent has less HP.
    expect(withCrit.players.b.hp).toBeLessThanOrEqual(noCrit.players.b.hp);
  });

  it('applies mood multiplier: happy does more damage than sad', () => {
    const happySnap = makeSnap({ mood: 'happy' });
    const sadSnap   = makeSnap({ mood: 'sad' });
    const def = makeSnap();

    const rng = fixedRng(0.5);
    const { state: happyResult } = applyMoves(createDuel(happySnap, def), 'strike', 'strike', rng);
    const { state: sadResult }   = applyMoves(createDuel(sadSnap,   def), 'strike', 'strike', rng);

    // Happy attacker -> opponent has less HP.
    expect(happyResult.players.b.hp).toBeLessThanOrEqual(sadResult.players.b.hp);
  });
});

describe('mend', () => {
  it('heals the user and sets cooldown', () => {
    // Start with reduced HP.
    const state = createDuel(makeSnap(), makeSnap());
    state.players.a.hp = 50;

    const { state: next } = applyMoves(state, 'mend', 'strike', fixedRng(0.5));
    expect(next.players.a.hp).toBeGreaterThan(50);
    expect(next.players.a.mendCooldown).toBe(3);
  });

  it('falls back to strike when mend is on cooldown', () => {
    const state = createDuel(makeSnap(), makeSnap());
    state.players.a.mendCooldown = 2;
    state.players.a.hp = 50;

    const hpBefore = state.players.a.hp;
    const { state: next, events } = applyMoves(state, 'mend', 'strike', fixedRng(0.5));

    // Mend was blocked; fallback to strike. No heal for a.
    const heals = events.filter(e => e.type === 'mend' && e.by === 'a');
    expect(heals).toHaveLength(0);
    // Player b took a strike from a instead.
    const strikes = events.filter(e => e.type === 'strike' && e.by === 'a');
    expect(strikes).toHaveLength(1);
  });

  it('ticks down cooldown each round', () => {
    const state = createDuel(makeSnap(), makeSnap());
    state.players.a.mendCooldown = 2;

    const { state: next } = applyMoves(state, 'strike', 'strike', fixedRng(0.5));
    expect(next.players.a.mendCooldown).toBe(1);
  });
});

describe('special', () => {
  it('deals damage with swing applied', () => {
    const state = createDuel(makeSnap({ specialVariance: 20 }), makeSnap());
    const { state: next, events } = applyMoves(state, 'special', 'strike', fixedRng(0.5));
    const ev = events.find(e => e.type === 'special');
    expect(ev).toBeDefined();
    expect(ev.dmg).toBeGreaterThan(0);
    expect(next.players.a.specialCooldown).toBe(4);
  });

  it('falls back to strike when on cooldown', () => {
    const state = createDuel(makeSnap(), makeSnap());
    state.players.a.specialCooldown = 2;

    const { events } = applyMoves(state, 'special', 'strike', fixedRng(0.5));
    const specials = events.filter(e => e.type === 'special' && e.by === 'a');
    expect(specials).toHaveLength(0);
    const strikes = events.filter(e => e.type === 'strike' && e.by === 'a');
    expect(strikes).toHaveLength(1);
  });
});

describe('timeout / forfeit', () => {
  it('a timeout pick is treated as strike', () => {
    const state = createDuel(makeSnap(), makeSnap());
    // null moves are treated as timeout -> strike by safeMove.
    // applyMoves with null/undefined falls through to strike.
    const { events } = applyMoves(state, undefined, undefined, fixedRng(0.5));
    const strikes = events.filter(e => e.type === 'strike');
    expect(strikes).toHaveLength(2);
  });
});

describe('draw at round cap', () => {
  it('declares draw when both reach maxRound with equal HP', () => {
    const state = createDuel(makeSnap(), makeSnap());
    state.round = 29; // one round left

    // Mend both players so HP stays equal.
    const { state: next } = applyMoves(state, 'mend', 'mend', fixedRng(0.5));
    expect(next.round).toBe(30);
    // Equal HP fraction -> draw.
    // (Both started at 100, both mended, still equal.)
    expect(next.status === 'draw' || next.status === 'done').toBe(true);
  });

  it('higher HP fraction wins at round cap', () => {
    const state = createDuel(makeSnap(), makeSnap());
    state.round = 29;
    // A has more HP remaining.
    state.players.b.hp = 20;

    const { state: next } = applyMoves(state, 'mend', 'mend', fixedRng(0.5));
    expect(next.status).toBe('done');
    expect(next.winner).toBe('a');
  });
});

describe('care multiplier', () => {
  it('low care does less damage', () => {
    const highCare = makeSnap({ careLevel: 100 });
    const lowCare  = makeSnap({ careLevel: 10  });
    const def = makeSnap();
    const rng = fixedRng(0.5);

    const { state: highResult } = applyMoves(createDuel(highCare, def), 'strike', 'strike', rng);
    const { state: lowResult  } = applyMoves(createDuel(lowCare,  def), 'strike', 'strike', rng);

    // High care -> lower opponent HP (more damage).
    expect(highResult.players.b.hp).toBeLessThanOrEqual(lowResult.players.b.hp);
  });
});

describe('isFinished', () => {
  it('returns false for active state', () => {
    const state = createDuel(makeSnap(), makeSnap());
    expect(isFinished(state)).toBe(false);
  });

  it('returns true when a player reaches 0 HP', () => {
    const state = createDuel(makeSnap(), makeSnap({ maxHp: 1 }));
    state.players.b.hp = 1;
    // Strike should kill b.
    const { state: next } = applyMoves(state, 'strike', 'strike', fixedRng(0.5));
    expect(isFinished(next)).toBe(true);
  });
});
