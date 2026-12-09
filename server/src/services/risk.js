import { config } from '../config.js';
import { getToken } from './liveStore.js';

// Risk thresholds (from config so they're easy to change).
const { priceDropPct, liquidityDropPct } = config.demo.riskThresholds;

/**
 * Checks whether any slot token is "at risk" of death.
 * Returns an array of { tokenId, symbol, reason, dropPct }.
 * An empty array means no risk.
 */
export function checkRisk(pet) {
  if (pet.status !== 'alive') return [];
  const risks = [];

  for (const slotName of ['core', 'needs', 'special']) {
    const token = pet.slots?.[slotName];
    if (!token?.id) continue;

    const entry = getToken(token.id);
    const sm = entry?.smoothed;
    if (!sm) continue;

    const symbol = token.symbol || token.id;

    // Price risk: 24h change below -priceDropPct.
    if (typeof sm.change24h === 'number' && sm.change24h <= -priceDropPct) {
      risks.push({
        tokenId: token.id,
        symbol,
        reason: 'price',
        dropPct: Math.round(Math.abs(sm.change24h))
      });
      continue; // one risk per token
    }

    // Liquidity risk: check last two liquidity readings.
    // We use the smoothed liquidity compared to what's in the previous snapshot.
    // If current liquidity is 40% or less of what we expect (proxy: volume drop).
    const liq = sm.liquidity ?? 0;
    const vol = sm.volume24h ?? 0;
    // Simple heuristic: if liquidity < $10k it is effectively drained.
    if (liq > 0 && liq < 10_000) {
      risks.push({ tokenId: token.id, symbol, reason: 'liquidity', dropPct: 100 });
    }
  }

  return risks;
}

/**
 * Given existing warnings and the new risk list, returns updated warnings
 * and a flag for whether any are new (should fire push/banner).
 * Only fires once per token per risk episode; clears when recovered.
 */
export function updateWarnings(existingWarnings, newRisks) {
  const existing = existingWarnings || [];
  const newIds = new Set(newRisks.map(r => r.tokenId));
  const existingIds = new Set(existing.map(w => w.tokenId));

  // Keep warnings for tokens still at risk.
  const kept = existing.filter(w => newIds.has(w.tokenId));
  const keptIds = new Set(kept.map(w => w.tokenId));

  // Add warnings for newly at-risk tokens.
  const added = newRisks
    .filter(r => !keptIds.has(r.tokenId))
    .map(r => ({ ...r, firedAt: new Date() }));

  const updated = [...kept, ...added];
  const hasNew = added.length > 0;
  return { warnings: updated, hasNew };
}
