import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Pet } from '../models/Pet.js';
import { TokenSnapshot } from '../models/TokenSnapshot.js';
import { config } from '../config.js';
import { getMarkets } from '../services/coingecko.js';
import { validateSlot } from '../services/slotValidator.js';
import { applyTask, applyDecay, offlineSummary } from '../services/careEngine.js';
import { petLiveView, slotTokenStats } from '../services/petLive.js';
import { careLevel, stageFromCare } from '../services/marketStats.js';
import { randomSpecies, normalizeSpecies } from '../services/species.js';

export const petsRouter = Router();

// Hatch a new pet (starts as an egg; the 'hatch' task opens it).
// The species is a surprise: the server picks one of cat/dog/turtle/fox.
petsRouter.post('/pets', requireAuth, async (req, res) => {
  const { name } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'name required' });
  }
  const existing = await Pet.findOne({ owner: req.wallet, status: 'alive' });
  if (existing) return res.status(409).json({ error: 'You already have a living pet' });

  const pet = await Pet.create({
    owner: req.wallet,
    name: name.trim(),
    species: randomSpecies()
  });
  res.status(201).json({ pet: petLiveView(pet) });
});

// Rename a pet.
petsRouter.put('/pets/:id/name', requireAuth, async (req, res) => {
  const pet = await Pet.findById(req.params.id);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  if (pet.owner !== req.wallet) return res.status(403).json({ error: 'Not your pet' });

  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 20) {
    return res.status(400).json({ error: 'name required, 20 characters max' });
  }
  pet.name = name;
  await pet.save();
  res.json({ pet: petLiveView(pet) });
});

// Live pet state + "while you were gone" (offline aging).
petsRouter.get('/pets/:id', requireAuth, async (req, res) => {
  const pet = await Pet.findById(req.params.id);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  if (pet.owner !== req.wallet) return res.status(403).json({ error: 'Not your pet' });

  const now = new Date();
  const awayMs = now - new Date(pet.lastSeenAt || pet.lastUpdated);
  let away = null;

  if (awayMs > config.game.awayAfterMs && pet.status === 'alive') {
    // Away: needs drain at 0.5x, care points accrue at 0.25x.
    const minutes = awayMs / 60000;
    const before = { ...pet.needs };
    const drainMult = 0.5 * 1.0; // away drain (needDrain multiplier ignored while away)
    pet.needs = applyDecay(pet.needs, minutes, config.game.awayNeedDrainMult, 50);
    pet.needsUpdatedAt = now;
    const careGained = minutes * 0.01 * 0; // placeholder; care accrues below
    const accrual = (minutes / 60) * 1.2 * config.game.awayCareRate; // ~1.2 care/h awake, scaled
    pet.carePoints = (pet.carePoints || 0) + accrual;
    if (pet.stage !== 'egg') pet.stage = stageFromCare(pet.stage, pet.carePoints, true);

    // Biggest token move while away (from snapshot history).
    let biggest = null;
    for (const slot of ['core', 'needs', 'special']) {
      const t = pet.slots?.[slot];
      if (!t) continue;
      const first = await TokenSnapshot.findOne({ tokenId: t.id, ts: { $lt: new Date(now - awayMs) } }).sort({ ts: -1 });
      const last = await TokenSnapshot.findOne({ tokenId: t.id }).sort({ ts: -1 });
      if (first && last) {
        const move = ((last.price - first.price) / first.price) * 100;
        if (!biggest || Math.abs(move) > Math.abs(biggest.move)) {
          biggest = { symbol: t.symbol || t.id, move: Math.round(move * 100) / 100 };
        }
      }
    }
    away = offlineSummary(Math.round(minutes), before, pet.needs, accrual, biggest);
  }

  pet.lastSeenAt = now;
  await pet.save();
  res.json({ pet: petLiveView(pet), away });
});

// Assign tokens to the three named slots (CORE, NEEDS, SPECIAL).
// Body: { slots: { core: {id, symbol, chain, address, thumb}, needs: {...}, special: {...} } }
// Legacy shape { tokens: [...] } maps to slots in order.
petsRouter.put('/pets/:id/tokens', requireAuth, async (req, res) => {
  const pet = await Pet.findById(req.params.id);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  if (pet.owner !== req.wallet) return res.status(403).json({ error: 'Not your pet' });

  const body = req.body || {};
  const incoming = body.slots || {};
  const next = { core: null, needs: null, special: null };

  const names = ['core', 'needs', 'special'];
  // legacy mapping
  if (!body.slots && Array.isArray(body.tokens)) {
    body.tokens.slice(0, 3).forEach((t, i) => { incoming[names[i]] = t; });
  }

  const ids = Object.keys(incoming).length ? [...new Set(Object.values(incoming).map(t => t?.id).filter(Boolean))] : [];
  const markets = ids.length ? await getMarkets(ids).catch(() => [] ) : [];
  const marketById = new Map(markets.map(m => [m.id, m]));
  const warningsBySlot = {};

  for (const slotName of names) {
    const t = incoming[slotName];
    if (!t) continue; // empty slot is allowed
    if (!t.id || typeof t.id !== 'string') return res.status(400).json({ error: `slot ${slotName} needs a token id` });
    const market = marketById.get(t.id) || {};
    const check = await validateSlot(t.id, market);
    if (!check.ok) {
      return res.status(400).json({ error: `${slotName}: ${t.symbol || t.id} rejected - ${check.reason}` });
    }
    if (check.warnings.length) warningsBySlot[slotName] = check.warnings;
    next[slotName] = {
      id: t.id,
      symbol: t.symbol || '',
      chain: t.chain || '', // multi-chain CoinGecko coin; '' = no single chain
      address: t.address || '',
      thumb: t.thumb || ''
    };
  }

  pet.slots = next;
  pet.tokens = names.map(n => next[n]).filter(Boolean); // keep legacy field in sync
  await pet.save();
  res.json({ pet: petLiveView(pet), warnings: warningsBySlot });
});

// Care loop tasks: feed, play, clean, rest, hatch.
petsRouter.post('/pets/:id/task', requireAuth, async (req, res) => {
  const pet = await Pet.findById(req.params.id);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  if (pet.owner !== req.wallet) return res.status(403).json({ error: 'Not your pet' });

  const task = String(req.body?.task || '');
  const stats = petLiveView(pet).stats; // for taskBoostMultiplier
  const result = applyTask(pet, task, { taskBoostMultiplier: stats.taskBoostMultiplier });
  if (!result.ok) return res.status(400).json({ error: result.error });

  const updated = result.pet;
  pet.needs = updated.needs;
  pet.carePoints = updated.carePoints;
  pet.taskCooldowns = updated.taskCooldowns;
  pet.restingUntil = updated.restingUntil;
  pet.needsUpdatedAt = new Date();
  pet.reviveFeeds = updated.reviveFeeds;
  pet.status = updated.status;
  pet.stage = updated.stage;
  pet.lastSeenAt = new Date();
  await pet.save();

  res.json({
    ok: true,
    revived: result.revived || false,
    hatched: result.hatched || false,
    careGained: result.careGained || 0,
    pet: petLiveView(pet)
  });
});

export { careLevel };
