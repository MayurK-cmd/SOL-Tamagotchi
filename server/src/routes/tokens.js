import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { searchTokens } from '../services/coingecko.js';

export const tokensRouter = Router();

// Search CoinGecko for tokens to feed a pet.
tokensRouter.get('/tokens/search', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ coins: [] });
  const coins = await searchTokens(q);
  res.json({ coins });
});
