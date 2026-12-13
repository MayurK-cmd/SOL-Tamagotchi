import { describe, it, expect, vi, beforeEach } from 'vitest';

// Slot validation after the Solana-pool filter removal: ANY CoinGecko coin
// (SOL/BTC/ETH majors included) may be slotted; only stablecoins are blocked.
process.env.COINGECKO_API_KEY = 'CG-DEMO-TEST-KEY';
process.env.COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';

const { cache } = await import('../src/services/cache.js');
const { validateSlot, isStableHeuristic } = await import('../src/services/slotValidator.js');

beforeEach(() => {
  cache.clear();
  // Coin detail (categories) lookup: usd-coin is categorised as a stablecoin,
  // everything else returns no categories.
  global.fetch = vi.fn(async (url) => {
    const u = String(url);
    const categories = u.includes('usd-coin') ? ['Stablecoins'] : [];
    return { ok: true, status: 200, json: async () => ({ categories }) };
  });
});

describe('validateSlot (no pool filter)', () => {
  it('allows BTC (no Solana platform/pool at all)', async () => {
    const market = { current_price: 67000, price_change_percentage_24h: 2.5, high_24h: 70000, low_24h: 64000 };
    const r = await validateSlot('bitcoin', market);
    expect(r.ok).toBe(true);
    expect(r.warnings).toEqual([]);
  });

  it('allows SOL (native coin, no platforms.solana entry)', async () => {
    const market = { current_price: 150, price_change_percentage_24h: -3, high_24h: 160, low_24h: 140 };
    const r = await validateSlot('solana', market);
    expect(r.ok).toBe(true);
  });

  it('allows ETH and long-tail Solana tokens alike', async () => {
    const eth = await validateSlot('ethereum', { current_price: 3500, price_change_percentage_24h: 1.2, high_24h: 3600, low_24h: 3400 });
    expect(eth.ok).toBe(true);
    const bonk = await validateSlot('bonk', { current_price: 0.00002, price_change_percentage_24h: 5, high_24h: 0.00003, low_24h: 0.000015 });
    expect(bonk.ok).toBe(true);
    expect(bonk.warnings.join(' ')).toMatch(/under \$1/);
  });

  it('still rejects stablecoins by heuristic (price ~$1, flat, narrow range)', async () => {
    const market = { current_price: 1.0, price_change_percentage_24h: 0.1, high_24h: 1.002, low_24h: 0.998 };
    expect(isStableHeuristic(market)).toBe(true);
    const r = await validateSlot('some-stable', market);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/Stablecoins don't move/);
  });

  it('still rejects stablecoins by category even when the heuristic would pass', async () => {
    // 2% daily move defeats the heuristic, but the category check must catch it.
    const market = { current_price: 1.01, price_change_percentage_24h: 2, high_24h: 1.03, low_24h: 0.99 };
    const r = await validateSlot('usd-coin', market);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/Stablecoins don't move/);
  });
});
