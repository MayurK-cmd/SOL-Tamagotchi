import { config } from '../config.js';
import { cache } from './cache.js';
import { cgFetch, hasSolanaPool } from './coingecko.js';

// Block or warn on tokens chosen for slots (GAME_LOGIC section 1).
// Pure checks live in isStableHeuristic so tests can run without the API.

export function isStableHeuristic(market) {
  // market: { current_price, price_change_percentage_24h, high_24h, low_24h }
  const c = config.game.stablecoin;
  const price = market?.current_price;
  const chg = market?.price_change_percentage_24h;
  if (typeof price !== 'number') return false;
  const nearOne = Math.abs(price - 1) < c.priceBand;
  const flat = typeof chg === 'number' ? Math.abs(chg) < c.changeBand : true;
  let narrowRange = true;
  if (typeof market.high_24h === 'number' && typeof market.low_24h === 'number' && price > 0) {
    const range = ((market.high_24h - market.low_24h) / price) * 100;
    narrowRange = range < c.range7dBand;
  }
  return nearOne && flat && narrowRange;
}

export function warnings(market) {
  const c = config.game.stablecoin;
  const out = [];
  const price = market?.current_price;
  if (typeof price === 'number' && price < c.warnUnderPrice) {
    out.push('This token is under $1, this pet will be sleepy');
  }
  const high = market?.high_24h;
  const low = market?.low_24h;
  if (typeof high === 'number' && typeof low === 'number' && price > 0) {
    const range = ((high - low) / price) * 100;
    if (range < c.lowVolWarnRange) {
      out.push('This token barely moves, this pet will be sleepy');
    }
  }
  return out;
}

// CoinGecko coin detail (categories) cached 24h. Used for the stablecoin category check.
async function getCoinCategories(id) {
  const key = `coin-cats:${id}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const data = await cgFetch(`/coins/${encodeURIComponent(id)}`, {
    localization: 'false',
    tickers: 'false',
    market_data: 'true',
    community_data: 'false',
    developer_data: 'false'
  });
  const cats = data?.categories || [];
  cache.set(key, cats, 24 * 3600 * 1000);
  return cats;
}

// Full check: returns { ok, reason, warnings } for putting a token in a slot.
export async function validateSlot(coinId, market) {
  // 0. Must have a Solana DEX pool (pool data drives NEEDS and SPECIAL).
  const poolOk = await hasSolanaPool(coinId).catch(() => false);
  if (!poolOk) {
    return { ok: false, reason: 'No Solana pool data for this token', warnings: [] };
  }
  // 1. Heuristic first (works offline, no extra call).
  if (isStableHeuristic(market)) {
    return { ok: false, reason: 'Stablecoins don\'t move, pick a token with some life', warnings: [] };
  }
  // 2. Category check (cached, one call per token per day).
  try {
    const cats = await getCoinCategories(coinId);
    if (cats.some(c => /stablecoin/i.test(String(c)))) {
      return { ok: false, reason: 'Stablecoins don\'t move, pick a token with some life', warnings: [] };
    }
  } catch {
    // category lookup failed: heuristic already passed, allow with warnings
  }
  return { ok: true, reason: null, warnings: warnings(market) };
}
