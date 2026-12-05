import { Pet } from '../models/Pet.js';
import { getMarkets, getOnchainToken, getTokenPools } from '../services/coingecko.js';
import { updateToken, clear } from '../services/liveStore.js';

// Fetch job: batched /coins/markets for every slotted token, every 60s.
export async function fetchMarkets() {
  const pets = await Pet.find({ status: 'alive' });
  const ids = [
    ...new Set(pets.flatMap(p => ['core', 'needs', 'special'].map(s => p.slots?.[s]?.id).filter(Boolean)))
  ];
  console.log('fetchMarkets: ids =', ids.join(',') || '(none)');
  if (ids.length === 0) return;
  const markets = await getMarkets(ids);
  console.log('fetchMarkets: got', markets.length, 'markets');
  for (const m of markets) {
    updateToken(m.id, {
      price: m.current_price,
      change24h: m.price_change_percentage_24h ?? 0,
      volume24h: m.total_volume ?? 0,
      marketCap: m.market_cap ?? 0,
      high24h: m.high_24h ?? 0,
      low24h: m.low_24h ?? 0,
      change7d: m.price_change_percentage_7d_in_currency ?? 0
    });
  }
}

// Onchain job: liquidity + trade counts for slotted Solana tokens, every 15s.
// Soft-fails per token (thin data stays neutral).
export async function fetchOnchain() {
  const pets = await Pet.find({ status: 'alive' });
  const withAddress = new Map();
  for (const p of pets) {
    for (const slot of ['core', 'needs', 'special']) {
      const t = p.slots?.[slot];
      if (t?.id && t?.address && !withAddress.has(t.id)) withAddress.set(t.id, t.address);
    }
  }
  for (const [id, address] of withAddress) {
    try {
      const tokenData = await getOnchainToken(address);
      const reserve = tokenData?.data?.total_reserve_in_usd;
      if (typeof reserve === 'number') updateToken(id, { liquidity: reserve });

      const pools = await getTokenPools(address);
      const list = pools?.data || [];
      const top = list.reduce((a, b) => ((b.reserve_in_usd || 0) > (a?.reserve_in_usd || 0) ? b : a), list[0]);
      const tx = top?.transactions?.h24;
      if (tx && typeof tx.buys === 'number') {
        updateToken(id, { trades24h: (tx.buys || 0) + (tx.sells || 0) });
      }
    } catch {
      // no onchain data for this token right now
    }
  }
}
