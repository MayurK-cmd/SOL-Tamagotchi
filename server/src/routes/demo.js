import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Pet } from '../models/Pet.js';
import { config } from '../config.js';
import { petLiveView } from '../services/petLive.js';
import { randomSpecies } from '../services/species.js';
import { updateToken, getToken } from '../services/liveStore.js';
// JSON import assertions (`assert { type: 'json' }`) were removed in modern
// Node; read the fixture with fs so this boots on Node 20/22/24 alike.
import { readFileSync } from 'node:fs';
const demoTokens = JSON.parse(
  readFileSync(new URL('../fixtures/demoTokens.json', import.meta.url), 'utf8')
);

export const demoRouter = Router();

function demoGuard(res) {
  if (!config.demo.enabled) {
    res.status(403).json({ error: 'Demo mode is not enabled' });
    return true;
  }
  return false;
}

// GET /api/demo/status – is demo on?
demoRouter.get('/demo/status', (req, res) => {
  res.json({ enabled: config.demo.enabled });
});

// POST /api/demo/pet – create a pre-aged Adult demo pet for the signed-in wallet.
demoRouter.post('/demo/pet', requireAuth, async (req, res) => {
  if (demoGuard(res)) return;

  // Remove any existing demo pet for this wallet.
  await Pet.deleteMany({ owner: req.wallet, isDemo: true });

  const slots = {
    core:    { id: demoTokens[0].id, symbol: demoTokens[0].symbol, chain: 'solana', address: demoTokens[0].address, thumb: demoTokens[0].thumb },
    needs:   { id: demoTokens[1].id, symbol: demoTokens[1].symbol, chain: 'solana', address: demoTokens[1].address, thumb: demoTokens[1].thumb },
    special: { id: demoTokens[2].id, symbol: demoTokens[2].symbol, chain: 'solana', address: demoTokens[2].address, thumb: demoTokens[2].thumb }
  };

  const pet = await Pet.create({
    owner: req.wallet,
    name: 'Demo Pet',
    species: randomSpecies(),
    stage: 'adult',
    carePoints: 100,
    status: 'alive',
    isDemo: true,
    slots,
    tokens: Object.values(slots),
    needs: { hunger: 70, energy: 70, hygiene: 70, happiness: 70 }
  });

  // Seed the live store with fixture data so stats compute immediately.
  for (const t of demoTokens) {
    updateToken(t.id, {
      price: t.current_price,
      change24h: t.price_change_percentage_24h,
      marketCap: t.market_cap,
      volume24h: t.total_volume,
      liquidity: 5_000_000,
      trades24h: 10000,
      change7d: 0
    });
  }

  res.status(201).json({ pet: petLiveView(pet) });
});

// POST /api/demo/rug – simulate a rug on the CORE token.
demoRouter.post('/demo/rug', requireAuth, async (req, res) => {
  if (demoGuard(res)) return;
  const pet = await Pet.findOne({ owner: req.wallet, status: 'alive', isDemo: true });
  if (!pet) return res.status(404).json({ error: 'No active demo pet' });

  const coreId = pet.slots?.core?.id;
  if (!coreId) return res.status(400).json({ error: 'Demo pet has no CORE token' });

  // Crash the live store entry for the CORE token.
  const existing = getToken(coreId) || { smoothed: {}, updatedAt: new Date() };
  updateToken(coreId, {
    change24h: config.demo.rugCrashChange,
    price: (existing.smoothed.price || 0.000015) * 0.1,
    liquidity: 1000,
    volume24h: 1000
  });

  res.json({ ok: true, message: 'CORE token crashed. The next game tick will trigger death.' });
});

// GET /api/demo/speed – current speed multiplier.
demoRouter.get('/demo/speed', requireAuth, (req, res) => {
  if (demoGuard(res)) return;
  res.json({ speedMultiplier: config.demo.speedMultiplier });
});

// GET /api/demo/tokens – fixture tokens for the demo picker.
demoRouter.get('/demo/tokens', (req, res) => {
  if (demoGuard(res)) return;
  res.json({ tokens: demoTokens });
});
