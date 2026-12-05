import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Pet } from '../models/Pet.js';
import { User } from '../models/User.js';
import { petLiveView } from '../services/petLive.js';

export const meRouter = Router();

// Everything saved for this wallet: the current pet (the living one, or the most recent
// one if it has died so the memorial survives a re-login), plus account details.
meRouter.get('/me', requireAuth, async (req, res) => {
  const owner = req.wallet;
  // Any authenticated call counts as "seen" (drives offline aging).
  await Pet.updateMany({ owner }, { $set: { lastSeenAt: new Date() } });
  const [alive, user, petsHatched] = await Promise.all([
    Pet.findOne({ owner, status: 'alive' }).sort({ _id: -1 }),
    User.findOne({ wallet: owner }),
    Pet.countDocuments({ owner })
  ]);
  const pet = alive || (await Pet.findOne({ owner }).sort({ _id: -1 }));
  res.json({
    wallet: owner,
    pet: pet ? petLiveView(pet) : null,
    profile: {
      memberSince: user?.createdAt || null,
      lastLoginAt: user?.lastLoginAt || null,
      petsHatched
    },
    preferences: { musicEnabled: user?.preferences?.musicEnabled ?? true }
  });
});

// Save account preferences for this wallet.
meRouter.put('/me/preferences', requireAuth, async (req, res) => {
  const { musicEnabled } = req.body || {};
  if (typeof musicEnabled !== 'boolean') {
    return res.status(400).json({ error: 'musicEnabled must be true or false' });
  }
  const user = await User.findOneAndUpdate(
    { wallet: req.wallet },
    { $set: { 'preferences.musicEnabled': musicEnabled }, $setOnInsert: { wallet: req.wallet } },
    { upsert: true, new: true }
  );
  res.json({ preferences: { musicEnabled: user.preferences.musicEnabled } });
});
