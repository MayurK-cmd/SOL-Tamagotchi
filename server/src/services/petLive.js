import { getToken } from './liveStore.js';
import { tokenStats, petStats, careLevel, stageFromCare } from './marketStats.js';
import { config } from '../config.js';
import { normalizeSpecies } from './species.js';

// Build the live (5s) view of a pet for the client and the WebSocket push.

export function slotTokenStats(token) {
  if (!token) return null;
  const s = getToken(token.id);
  const sm = s.smoothed;
  const stats = tokenStats({
    change24h: sm.change24h,
    marketCap: sm.marketCap,
    liquidity: sm.liquidity,
    volume24h: sm.volume24h,
    trades24h: sm.trades24h
  });
  const range7dPct = Math.abs(sm.change7d ?? 0) * 1.5; // proxy for 7d range
  return {
    id: token.id,
    symbol: token.symbol,
    chain: token.chain,
    address: token.address,
    thumb: token.thumb,
    price: sm.price,
    change24h: sm.change24h,
    updatedAt: s.updatedAt,
    stats,
    range7dPct
  };
}

export function petLiveView(pet) {
  const core = slotTokenStats(pet.slots?.core);
  const needs = slotTokenStats(pet.slots?.needs);
  const special = slotTokenStats(pet.slots?.special);

  const stats = petStats(core?.stats, needs?.stats, { ...(special?.stats || {}), range7dPct: special?.range7dPct ?? 0 });

  const care = careLevel(pet.needs);
  const resting = pet.restingUntil && new Date(pet.restingUntil) > new Date();

  // Fast mood from the smoothed core change (2% bands, GAME_LOGIC 2).
  const chg = core?.change24h ?? 0;
  let mood = chg > 2 ? 'happy' : chg < -2 ? 'sad' : 'calm';
  if (care < 40 || (pet.health ?? 100) < 40) mood = 'sick';
  if (pet.status === 'dead') mood = 'sad';

  return {
    id: pet._id,
    name: pet.name,
    species: normalizeSpecies(pet.species),
    stage: pet.stage,
    mood,
    health: Math.round(pet.health ?? 0),
    status: pet.status,
    deathReason: pet.deathReason,
    careLevel: care,
    carePoints: pet.carePoints ?? 0,
    needs: {
      hunger: Math.round(pet.needs?.hunger ?? 0),
      energy: Math.round(pet.needs?.energy ?? 0),
      hygiene: Math.round(pet.needs?.hygiene ?? 0),
      happiness: Math.round(pet.needs?.happiness ?? 0)
    },
    resting,
    restingUntil: pet.restingUntil,
    taskCooldowns: pet.taskCooldowns,
    reviveFeeds: pet.reviveFeeds ?? 0,
    stats,
    slots: { core, needs, special },
    lastUpdated: pet.needsUpdatedAt || pet.lastUpdated
  };
}
