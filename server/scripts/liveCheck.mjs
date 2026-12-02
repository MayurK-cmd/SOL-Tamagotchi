// Scratch script: test every endpoint we plan to use, live, keyless.
// Run: node scripts/liveCheck.mjs
import { searchTokens, getMarkets, getMarketChart, getOnchainToken, getTokenPools } from '../src/services/coingecko.js';

// BONK contract on Solana
const BONK = 'DezXAZ8z7PnrnRJjz3wKcJEUu4kJvsiuHnpS3oqA3fB';

const out = {};

try { out.search = (await searchTokens('bonk')).slice(0, 3).map(c => `${c.id} (${c.symbol})`); } catch (e) { out.search = 'FAIL: ' + e.message; }
try { out.markets = (await getMarkets(['bonk'])).map(m => ({ id: m.id, price: m.current_price, chg24h: m.price_change_percentage_24h, vol: m.total_volume })); } catch (e) { out.markets = 'FAIL: ' + e.message; }
try { const c = await getMarketChart('bonk', 1); out.chart = `${c.prices.length} hourly points`; } catch (e) { out.chart = 'FAIL: ' + e.message; }
try { const t = await getOnchainToken(BONK); out.onchainToken = { name: t.data?.name, symbol: t.data?.symbol, price: t.data?.price_usd, reserve: t.data?.total_reserve_in_usd }; } catch (e) { out.onchainToken = 'FAIL: ' + e.message; }
try { const p = await getTokenPools(BONK); out.pools = (p.data || []).slice(0, 2).map(x => ({ dex: x.dex, reserve: x.reserve_in_usd })); } catch (e) { out.pools = 'FAIL: ' + e.message; }

console.log(JSON.stringify(out, null, 2));
