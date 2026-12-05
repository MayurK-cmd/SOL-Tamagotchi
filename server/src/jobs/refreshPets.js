import { Pet } from '../models/Pet.js';
import { TokenSnapshot } from '../models/TokenSnapshot.js';
import { getMarkets, getOnchainToken } from '../services/coingecko.js';
import { computePetState } from '../services/petEngine.js';

// Runs every 5 minutes (see index.js). One batched markets call,
// optional onchain liquidity lookups, then recompute every live pet.
export async function refreshPets() {
  const pets = await Pet.find({ status: 'alive' });
  if (pets.length === 0) return { refreshed: 0 };

  // 1. All tracked token ids in one batched call.
  const ids = [...new Set(pets.flatMap((p) => p.tokens.map((t) => t.id)))];
  const markets = ids.length ? await getMarkets(ids) : [];
  const marketById = new Map(markets.map((m) => [m.id, m]));

  // 2. Onchain liquidity for tokens that have a Solana address.
  //    Skipped silently if the API errors (thin data stays neutral).
  const liquidityById = new Map();
  const tokenById = new Map(pets.flatMap((p) => p.tokens).map((t) => [t.id, t]));
  const withAddress = [...tokenById.entries()].filter(([, t]) => t.address);
  for (const [id, t] of withAddress) {
    try {
      const data = await getOnchainToken(t.address);
      const reserve = data?.data?.total_reserve_in_usd;
      if (typeof reserve === 'number') liquidityById.set(id, reserve);
    } catch (e) {
      // no liquidity data for this token
    }
  }

  // 3. Save one snapshot per token.
  //    "prev" is the oldest snapshot within the last 6 hours, so volume and
  //    liquidity changes are measured over hours, not one minute.
  const lookback = new Date(Date.now() - 6 * 3600 * 1000);
  const snapshotById = new Map();
  for (const id of ids) {
    const m = marketById.get(id);
    if (!m) continue; // token unknown to markets (thin data)
    const older = await TokenSnapshot.findOne({ tokenId: id, ts: { $lt: lookback } }).sort({ ts: -1 });
    const recent = await TokenSnapshot.findOne({ tokenId: id, ts: { $gte: lookback } }).sort({ ts: 1 });
    const prev = older || recent || null;
    const liquidity = liquidityById.get(id) ?? 0;
    const snap = await TokenSnapshot.create({
      tokenId: id,
      price: m.current_price,
      change24h: m.price_change_percentage_24h,
      volume24h: m.total_volume,
      liquidity,
      volatility: 0 // filled in later from market_chart if needed
    });
    snapshotById.set(id, {
      change24h: m.price_change_percentage_24h,
      volume24h: m.total_volume,
      prevVolume24h: prev?.volume24h ?? 0,
      liquidity,
      prevLiquidity: prev?.liquidity ?? 0,
      volatility: 0
    });
  }

  // 4. Recompute each pet.
  let refreshed = 0;
  for (const pet of pets) {
    const snapshots = pet.tokens.map((t) => snapshotById.get(t.id)).filter(Boolean);
    if (snapshots.length === 0) continue;
    const state = computePetState(pet, snapshots);
    pet.mood = state.mood;
    pet.health = state.health;
    pet.xp = state.xp;
    pet.xpToday = state.xpToday ?? pet.xpToday ?? 0;
    pet.stage = state.stage;
    pet.lastXpDate = state.lastXpDate || pet.lastXpDate;
    pet.lastUpdated = new Date();
    if (state.dead) {
      pet.status = 'dead';
      pet.deathReason = state.deathReason;
    }
    await pet.save();
    refreshed++;
  }
  return { refreshed, tokens: ids.length };
}
