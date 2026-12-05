import { Pet } from '../models/Pet.js';
import { TokenSnapshot } from '../models/TokenSnapshot.js';
import { getMarkets } from '../services/coingecko.js';
import { computePetState } from '../services/petEngine.js';

// Slow cron (every minute): snapshot history for all slotted tokens, plus
// health/mood/death recompute per pet via the existing petEngine rules.
// Live smoothed state is the 5s game tick (gameLoop.js); this is the record.

function slottedTokens(pet) {
  return ['core', 'needs', 'special'].map(s => pet.slots?.[s]).filter(Boolean);
}

export async function refreshPets() {
  const pets = await Pet.find({ status: 'alive' });
  if (pets.length === 0) return { refreshed: 0 };

  const ids = [...new Set(pets.flatMap(p => slottedTokens(p).map(t => t.id)))];
  const markets = ids.length ? await getMarkets(ids) : [];
  const marketById = new Map(markets.map(m => [m.id, m]));

  const lookback = new Date(Date.now() - 6 * 3600 * 1000);
  const snapshotById = new Map();
  for (const id of ids) {
    const m = marketById.get(id);
    if (!m) continue;
    const older = await TokenSnapshot.findOne({ tokenId: id, ts: { $lt: lookback } }).sort({ ts: -1 });
    const prev = older || (await TokenSnapshot.findOne({ tokenId: id }).sort({ ts: -1 }));
    await TokenSnapshot.create({
      tokenId: id,
      price: m.current_price,
      change24h: m.price_change_percentage_24h,
      volume24h: m.total_volume,
      liquidity: 0,
      volatility: 0
    });
    snapshotById.set(id, {
      change24h: m.price_change_percentage_24h,
      volume24h: m.total_volume,
      prevVolume24h: prev?.volume24h ?? 0,
      liquidity: 0,
      prevLiquidity: 0,
      volatility: 0
    });
  }

  let refreshed = 0;
  for (const pet of pets) {
    const snapshots = slottedTokens(pet).map(t => snapshotById.get(t.id)).filter(Boolean);
    if (snapshots.length === 0) continue;
    const state = computePetState(pet, snapshots);
    pet.health = state.health;
    pet.xp = state.xp;
    pet.xpToday = state.xpToday ?? pet.xpToday ?? 0;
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
