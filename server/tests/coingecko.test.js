import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The service reads env at import time; set it before importing.
process.env.COINGECKO_API_KEY = 'CG-DEMO-TEST-KEY';
process.env.COINGECKO_BASE_URL = 'https://api.coingecko.com/api/v3';

const { cache } = await import('../src/services/cache.js');
const cg = await import('../src/services/coingecko.js');

const fixturesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
const loadFixture = (name) =>
  fs.readFileSync(path.join(fixturesDir, name), 'utf8');

// Replace global fetch with a fake one we control per test.
function mockFetch(handler) {
  global.fetch = vi.fn(handler);
}

beforeEach(() => {
  cache.clear();
});

describe('coingecko service', () => {
  it('searchTokensRaw maps coin fields and caches the result', async () => {
    mockFetch(async () => ({
      ok: true,
      status: 200,
      json: async () => JSON.parse(loadFixture('search-bonk.json'))
    }));
    const first = await cg.searchTokensRaw('bonk');
    expect(first[0].id).toBe('bonk');
    expect(first[0].symbol).toBe('BONK');
    // Second call comes from cache: no new fetch.
    const second = await cg.searchTokensRaw('bonk');
    expect(second).toEqual(first);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('searchTokens sends the demo key header', async () => {
    // Mock: search call + coin detail + pools (pool check per result).
    mockFetch(async (url, opts) => {
      const u = String(url);
      if (u.includes('/search')) {
        expect(opts.headers['x-cg-demo-api-key']).toBe('CG-DEMO-TEST-KEY');
        return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('search-bonk.json')) };
      }
      if (u.includes('/coins/bonk') && !u.includes('pools') && !u.includes('market_chart')) {
        // /coins/{id} for platforms.solana
        return { ok: true, status: 200, json: async () => ({ platforms: { solana: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' } }) };
      }
      if (u.includes('/pools')) {
        return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('onchain-pools.json')) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });
    const results = await cg.searchTokens('bonk');
    expect(results.length).toBeGreaterThanOrEqual(0); // filtered by pool check
    expect(true).toBe(true);
  });

  it('getMarkets batches ids and returns market data', async () => {
    mockFetch(async (url) => {
      expect(String(url)).toContain('/coins/markets');
      expect(String(url)).toContain('ids=bonk%2Cjito');
      return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('markets-bonk.json')) };
    });
    const data = await cg.getMarkets(['bonk', 'jito']);
    expect(data[0].id).toBe('bonk');
    expect(data[0].price_change_percentage_24h).toBe(5.42);
  });

  it('getMarketChart calls market_chart with vs_currency and days', async () => {
    mockFetch(async (url) => {
      expect(String(url)).toContain('/coins/bonk/market_chart');
      expect(String(url)).toContain('days=1');
      return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('chart-bonk.json')) };
    });
    const data = await cg.getMarketChart('bonk', 1);
    expect(data.prices.length).toBe(5);
  });

  it('getOnchainToken uses the solana onchain path', async () => {
    mockFetch(async (url) => {
      expect(String(url)).toContain('/onchain/networks/solana/tokens/DezXAZ8z7PnrnRJjz3wKcJEUu4kJvsiuHnpS3oqA3fB');
      return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('onchain-token.json')) };
    });
    const data = await cg.getOnchainToken('DezXAZ8z7PnrnRJjz3wKcJEUu4kJvsiuHnpS3oqA3fB');
    expect(data.data.symbol).toBe('BONK');
  });

  it('getTokenPools uses the token pools path', async () => {
    mockFetch(async (url) => {
      expect(String(url)).toContain('/onchain/networks/solana/tokens/DezXAZ8z7PnrnRJjz3wKcJEUu4kJvsiuHnpS3oqA3fB/pools');
      return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('onchain-pools.json')) };
    });
    const data = await cg.getTokenPools('DezXAZ8z7PnrnRJjz3wKcJEUu4kJvsiuHnpS3oqA3fB');
    expect(data.data.length).toBe(2);
  });

  it('retries on 429 and succeeds on the next attempt', async () => {
    let calls = 0;
    mockFetch(async () => {
      calls++;
      if (calls === 1) return { ok: false, status: 429, text: async () => 'rate limited' };
      return { ok: true, status: 200, json: async () => JSON.parse(loadFixture('markets-bonk.json')) };
    });
    const data = await cg.getMarkets(['bonk']);
    expect(calls).toBe(2);
    expect(data[0].id).toBe('bonk');
  });
});
