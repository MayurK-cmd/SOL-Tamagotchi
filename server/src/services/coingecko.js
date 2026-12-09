import { config } from '../config.js';
import { cache } from './cache.js';

// The ONLY file that talks to CoinGecko. Every other module calls these helpers.
// - Demo key: header "x-cg-demo-api-key", base https://api.coingecko.com/api/v3
// - Pro key:  header "x-cg-pro-api-key", base https://pro-api.coingecko.com/api/v3
// Demo plan rate limit: 100 calls/min (errors count too).

const callTimes = []; // timestamps of recent calls, for our own limiter

async function throttle() {
  const limit = config.coingecko.maxCallsPerMinute;
  const windowStart = Date.now() - 60_000;
  while (callTimes.length && callTimes[0] < windowStart) callTimes.shift();
  if (callTimes.length >= limit) {
    const waitMs = callTimes[0] + 60_000 - Date.now() + 10;
    await sleep(waitMs);
  }
  callTimes.push(Date.now());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function authHeaders() {
  const headers = { accept: 'application/json' };
  if (config.coingecko.apiKey) {
    // Works for both plans: header name follows the base URL.
    const isPro = config.coingecko.baseUrl.includes('pro-api.coingecko.com');
    headers[isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = config.coingecko.apiKey;
  }
  return headers;
}

// Core fetch with 429/5xx backoff. Throws on final failure.
export async function cgFetch(path, params = {}) {
  const url = new URL(config.coingecko.baseUrl + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }

  let lastError;
  for (let attempt = 0; attempt <= config.coingecko.retries; attempt++) {
    await throttle();
    let res;
    try {
      res = await fetch(url, { headers: authHeaders() });
    } catch (err) {
      lastError = new Error('CoinGecko network error: ' + err.message);
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      lastError = new Error(`CoinGecko ${res.status} on ${path}`);
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`CoinGecko ${res.status} on ${path}: ${body.slice(0, 200)}`);
    }
    return res.json();
  }
  throw lastError || new Error('CoinGecko request failed');
}

// --- Cached helpers (one per endpoint we use) ---

// Search coins. Returns [{ id, symbol, name, thumb, large }].
// Raw search results (not pool-filtered) — used internally by the pool filter.
export async function searchTokensRaw(query) {
  const key = `search-raw:${query.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = await cgFetch('/search', { query });
  const coins = (data.coins || []).map((c) => ({
    id: c.id,
    symbol: c.symbol,
    name: c.name,
    thumb: c.thumb,
    large: c.large
  }));
  cache.set(key, coins, config.cache.searchTtlMs);
  return coins;
}

// Check whether a CoinGecko coin has a Solana DEX pool.
// Uses /coins/{id} `platforms.solana` for a contract address, then confirms with onchain token.
// Result cached 24h per coin to stay inside rate limits.
export async function hasSolanaPool(coinId) {
  const key = `has-sol-pool:${coinId}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  try {
    const detail = await cgFetch(`/coins/${encodeURIComponent(coinId)}`, {
      localization: 'false', tickers: 'false', market_data: 'false',
      community_data: 'false', developer_data: 'false'
    });
    const address = detail?.platforms?.solana;
    if (!address) {
      cache.set(key, false, 24 * 3600 * 1000);
      return false;
    }
    // Confirm the address has onchain data (pools endpoint).
    const pools = await cgFetch(`/onchain/networks/solana/tokens/${encodeURIComponent(address)}/pools`);
    const ok = Array.isArray(pools?.data) && pools.data.length > 0;
    cache.set(key, ok, 24 * 3600 * 1000);
    return ok;
  } catch {
    // If the API errors (rate limit on this coin), skip it conservatively.
    cache.set(key, false, 5 * 60 * 1000); // short cache on error so it retries sooner
    return false;
  }
}

// Search coins filtered to those with a Solana DEX pool.
export async function searchTokens(query) {
  const key = `search:${query.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const raw = await searchTokensRaw(query);
  // Check pool in parallel (up to first 10 results to stay inside rate limits).
  const candidates = raw.slice(0, 10);
  const checks = await Promise.all(candidates.map(c => hasSolanaPool(c.id).then(ok => ({ c, ok }))));
  const coins = checks.filter(x => x.ok).map(x => x.c);

  cache.set(key, coins, config.cache.searchTtlMs);
  return coins;
}

// Batched market data for coin ids.
// Returns array of CoinGecko market objects (price, market_cap, total_volume, price_change_percentage_24h ...).
export async function getMarkets(ids) {
  const idList = ids.join(',');
  const key = `markets:${idList}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = await cgFetch('/coins/markets', {
    vs_currency: 'usd',
    ids: idList
  });
  cache.set(key, data, config.cache.priceTtlMs);
  return data;
}

// Hourly chart data (for volatility). days=1 gives hourly points.
export async function getMarketChart(id, days = 1) {
  const key = `chart:${id}:${days}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = await cgFetch(`/coins/${encodeURIComponent(id)}/market_chart`, { vs_currency: 'usd', days });
  cache.set(key, data, config.cache.marketChartTtlMs);
  return data;
}

// Onchain token data by Solana contract address.
export async function getOnchainToken(address) {
  const key = `onchain-token:${address}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = await cgFetch(`/onchain/networks/solana/tokens/${encodeURIComponent(address)}`);
  cache.set(key, data, config.cache.tokenMetaTtlMs);
  return data;
}

// Top pools for an onchain token (liquidity).
export async function getTokenPools(address) {
  const key = `onchain-pools:${address}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = await cgFetch(`/onchain/networks/solana/tokens/${encodeURIComponent(address)}/pools`);
  cache.set(key, data, config.cache.marketChartTtlMs);
  return data;
}
