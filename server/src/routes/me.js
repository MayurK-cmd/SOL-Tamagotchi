import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Pet } from '../models/Pet.js';

export const meRouter = Router();

meRouter.get('/me', requireAuth, async (req, res) => {
  const pet = await Pet.findOne({ owner: req.wallet, status: 'alive' }).sort({ createdAt: -1 });
  res.json({ wallet: req.wallet, pet });
});
