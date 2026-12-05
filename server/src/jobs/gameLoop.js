import { config } from '../config.js';
import { Pet } from '../models/Pet.js';
import { getToken } from '../services/liveStore.js';
import { applyDecay, careLevel } from '../services/careEngine.js';
import { petLiveView } from '../services/petLive.js';
import { broadcastPet, watcherCount } from '../ws.js';
import { normalizeSpecies } from '../services/species.js';

// The 5s game tick (GAME_LOGIC section 2): decay needs, refresh the live
// view, push it to watchers, persist needs on a slower cadence.

let lastPersist = 0;

export async function gameTick() {
  const now = new Date();
  const pets = await Pet.find({ status: 'alive' });
  for (const pet of pets) {
    const minutes = (now - new Date(pet.needsUpdatedAt)) / 60000;
    if (minutes > 0) {
      // No watchers and no recent API activity -> away rules handled on read.
      const drainMult = needDrainMultiplierFor(pet);
      const coreMomentum = getMomentum(pet.slots?.core?.id);
      pet.needs = applyDecay(pet.needs, minutes, drainMult, coreMomentum);
      pet.needsUpdatedAt = now;
      // Stage follows care points (aging by caring).
      if (pet.stage !== 'egg' && pet.stage !== 'adult') {
        const stage = carePointsStage(pet.carePoints);
        if (stage !== pet.stage) pet.stage = stage;
      }
    }

    const persistDue = now - lastPersist > config.game.persistNeedsMs;
    if (persistDue) {
      pet.species = normalizeSpecies(pet.species);
      await pet.save();
    }
    if (watcherCount(pet._id) > 0) {
      broadcastPet(pet._id, { type: 'state', pet: petLiveView(pet) });
    }
  }
  if (now - lastPersist > config.game.persistNeedsMs) lastPersist = now.getTime();
}

function carePointsStage(carePoints) {
  const s = config.game.careStages;
  if (carePoints >= s.adult) return 'adult';
  if (carePoints >= s.teen) return 'teen';
  return 'baby';
}

function needDrainMultiplierFor(pet) {
  const sm = getToken(pet.slots?.needs?.id)?.smoothed;
  const vitality = sm ? clampVitality(sm) : 0;
  return 1.5 - 0.01 * vitality; // rich liquidity = slower drain, 0.5..1.5
}

function clampVitality(sm) {
  const liquidity = Math.max(1, sm.liquidity ?? sm.volume24h ?? 0);
  return Math.max(0, Math.min(100, 12.5 * (Math.log10(liquidity) - 4)));
}

function getMomentum(tokenId) {
  const sm = getToken(tokenId)?.smoothed;
  if (!sm || typeof sm.change24h !== 'number') return 50;
  return Math.max(0, Math.min(100, 50 + 5 * sm.change24h));
}

export function startGameLoop() {
  setInterval(() => {
    gameTick().catch(e => console.error('gameTick failed:', e.message));
  }, config.game.tickMs);

  setInterval(() => {
    import('./fetchers.js').then(m => m.fetchMarkets().catch(e => console.error('fetchMarkets failed:', e.message)));
  }, config.game.fetchMarketsMs);

  setInterval(() => {
    import('./fetchers.js').then(m => m.fetchOnchain().catch(e => console.error('fetchOnchain failed:', e.message)));
  }, config.game.fetchOnchainMs);
}
