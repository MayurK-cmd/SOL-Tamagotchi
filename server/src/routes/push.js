import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { isConfigured } from '../services/push.js';

export const pushRouter = Router();

// GET /api/push/vapid-public – client needs this to subscribe.
pushRouter.get('/push/vapid-public', (req, res) => {
  if (!isConfigured()) return res.status(503).json({ error: 'Push not configured' });
  res.json({ key: process.env.VAPID_PUBLIC_KEY });
});

// POST /api/push/subscribe – save a push subscription for this wallet.
pushRouter.post('/push/subscribe', requireAuth, async (req, res) => {
  if (!isConfigured()) return res.status(503).json({ error: 'Push not configured' });
  const sub = req.body?.subscription;
  if (!sub?.endpoint) return res.status(400).json({ error: 'subscription required' });

  await User.findOneAndUpdate(
    { wallet: req.wallet },
    { $set: { pushSubscription: sub } },
    { upsert: false }
  );
  res.json({ ok: true });
});

// DELETE /api/push/subscribe – remove it.
pushRouter.delete('/push/subscribe', requireAuth, async (req, res) => {
  await User.findOneAndUpdate({ wallet: req.wallet }, { $unset: { pushSubscription: '' } });
  res.json({ ok: true });
});
