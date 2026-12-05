import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Pet } from '../models/Pet.js';
import { TokenSnapshot } from '../models/TokenSnapshot.js';
import { config } from '../config.js';
import { petView } from '../services/petView.js';

export const petsRouter = Router();

// Hatch a new pet.
petsRouter.post('/pets', requireAuth, async (req, res) => {
  const { name, species } = req.body || {};
  if (!name || typeof name !== 'string' || name.trim().length < 1) {
    return res.status(400).json({ error: 'name required' });
  }
  if (!config.pet.species.includes(species)) {
    return res.status(400).json({ error: `species must be one of ${config.pet.species.join(', ')}` });
  }
  const existing = await Pet.findOne({ owner: req.wallet, status: 'alive' });
  if (existing) return res.status(409).json({ error: 'You already have a living pet' });

  const pet = await Pet.create({
    owner: req.wallet,
    name: name.trim(),
    species
  });
  res.status(201).json({ pet: petView(pet) });
});

// Get one pet (with latest token data from snapshots).
petsRouter.get('/pets/:id', requireAuth, async (req, res) => {
  const pet = await Pet.findById(req.params.id);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  if (pet.owner !== req.wallet) return res.status(403).json({ error: 'Not your pet' });

  // Latest snapshot per token.
  const tokens = [];
  for (const t of pet.tokens) {
    const snap = await TokenSnapshot.findOne({ tokenId: t.id }).sort({ ts: -1 });
    tokens.push({
      ...t.toObject(),
      data: snap
        ? { price: snap.price, change24h: snap.change24h, volume24h: snap.volume24h, liquidity: snap.liquidity, ts: snap.ts }
        : null
    });
  }
  res.json({ pet: petView(pet, tokens) });
});

// Set the pet's food tokens (max 3).
petsRouter.put('/pets/:id/tokens', requireAuth, async (req, res) => {
  const pet = await Pet.findById(req.params.id);
  if (!pet) return res.status(404).json({ error: 'Pet not found' });
  if (pet.owner !== req.wallet) return res.status(403).json({ error: 'Not your pet' });

  const tokens = req.body?.tokens;
  if (!Array.isArray(tokens) || tokens.length > config.pet.maxTokens) {
    return res.status(400).json({ error: `tokens must be an array of at most ${config.pet.maxTokens}` });
  }
  const clean = [];
  for (const t of tokens) {
    if (!t || typeof t.id !== 'string' || t.id.length < 1) {
      return res.status(400).json({ error: 'each token needs an id' });
    }
    clean.push({
      id: t.id,
      symbol: typeof t.symbol === 'string' ? t.symbol : '',
      chain: typeof t.chain === 'string' ? t.chain : 'solana',
      address: typeof t.address === 'string' ? t.address : '',
      // Optional logo; only keep plain https URLs.
      thumb: typeof t.thumb === 'string' && /^https:\/\/[^\s"'<>]{1,300}$/.test(t.thumb) ? t.thumb : ''
    });
  }
  pet.tokens = clean;
  await pet.save();
  res.json({ pet: petView(pet) });
});
