import { Router } from 'express';
import crypto from 'node:crypto';
import { requireAuth } from '../middleware/auth.js';
import { Pet } from '../models/Pet.js';
import { Battle } from '../models/Battle.js';
import { config } from '../config.js';
import { buildCreateMatchTx, buildJoinMatchTx } from '../duel/escrow.js';
import { petLiveView } from '../services/petLive.js';

export const duelsRouter = Router();

// Helper: check a pet is duelable by this wallet.
async function getDuelablePet(wallet) {
  const pet = await Pet.findOne({ owner: wallet, status: 'alive' });
  if (!pet) return { pet: null, error: 'No living pet' };
  if (pet.isDemo) return { pet: null, error: 'Demo pets cannot duel' };
  if (pet.stage === 'egg') return { pet: null, error: 'Hatch your pet first' };
  const resting = pet.restingUntil && new Date(pet.restingUntil) > new Date();
  if (resting) return { pet: null, error: 'Pet is resting, cannot duel' };
  return { pet };
}

// Helper: check the player has no active duel.
async function hasActiveDuel(wallet) {
  const existing = await Battle.findOne({
    $or: [{ 'wallets.a': wallet }, { 'wallets.b': wallet }],
    status: { $in: ['funding', 'active'] }
  });
  return !!existing;
}

// GET /api/duels – open lobby (status=funding, joiner not yet in).
duelsRouter.get('/duels', async (req, res) => {
  const open = await Battle.find({
    status: 'funding',
    'wallets.b': ''
  }).sort({ createdAt: -1 }).limit(20);
  res.json({ duels: open.map(duelPublic) });
});

// POST /api/duels – create a duel (creator deposits immediately).
duelsRouter.post('/duels', requireAuth, async (req, res) => {
  const wagerSol = Number(req.body?.wagerSol);
  if (!wagerSol || wagerSol <= 0) return res.status(400).json({ error: 'wagerSol required (> 0)' });

  if (await hasActiveDuel(req.wallet)) {
    return res.status(409).json({ error: 'You already have an active duel' });
  }
  const { pet, error } = await getDuelablePet(req.wallet);
  if (error) return res.status(400).json({ error });

  const matchId = crypto.randomBytes(16).toString('hex');
  const matchIdBytes = Buffer.from(matchId, 'hex');
  const wagerLamports = Math.round(wagerSol * 1e9);

  let txBase64, pda, blockhash, lastValidBlockHeight;
  try {
    ({ tx: txBase64, pda, blockhash, lastValidBlockHeight } = await buildCreateMatchTx(req.wallet, wagerLamports, matchIdBytes));
  } catch (err) {
    console.error('buildCreateMatchTx failed:', err.message);
    return res.status(500).json({ error: 'Failed to build escrow transaction' });
  }

  await Battle.create({
    matchId,
    escrowAddress: pda,
    wallets: { a: req.wallet, b: '' },
    petIds: { a: pet._id.toString() },
    wagerLamports,
    status: 'funding'
  });

  res.status(201).json({
    matchId,
    escrowAddress: pda,
    wagerLamports,
    // Unsigned transaction for the wallet to sign+send.
    depositTx: txBase64,
    blockhash,
    lastValidBlockHeight,
    pet: petLiveView(pet)
  });
});

// GET /api/duels/:id – single duel.
duelsRouter.get('/duels/:id', async (req, res) => {
  const battle = await Battle.findOne({ matchId: req.params.id });
  if (!battle) return res.status(404).json({ error: 'Not found' });
  res.json({ duel: duelPublic(battle) });
});

// POST /api/duels/:id/join – joiner deposits and enters the duel.
duelsRouter.post('/duels/:id/join', requireAuth, async (req, res) => {
  const battle = await Battle.findOne({ matchId: req.params.id });
  if (!battle) return res.status(404).json({ error: 'Not found' });
  if (battle.status !== 'funding') return res.status(409).json({ error: 'Duel not open' });
  if (battle.wallets.b) return res.status(409).json({ error: 'Already has joiner' });
  if (battle.wallets.a === req.wallet) return res.status(400).json({ error: 'Cannot join your own duel' });

  if (await hasActiveDuel(req.wallet)) {
    return res.status(409).json({ error: 'You already have an active duel' });
  }
  const { pet, error } = await getDuelablePet(req.wallet);
  if (error) return res.status(400).json({ error });

  const matchIdBytes = Buffer.from(battle.matchId, 'hex');
  let txBase64, blockhash, lastValidBlockHeight;
  try {
    ({ tx: txBase64, blockhash, lastValidBlockHeight } = await buildJoinMatchTx(battle.wallets.a, req.wallet, matchIdBytes));
  } catch (err) {
    console.error('buildJoinMatchTx failed:', err.message);
    return res.status(500).json({ error: 'Failed to build escrow transaction' });
  }

  battle.wallets.b = req.wallet;
  battle.petIds.b = pet._id.toString();
  await battle.save();

  res.json({
    matchId: battle.matchId,
    escrowAddress: battle.escrowAddress,
    wagerLamports: battle.wagerLamports,
    depositTx: txBase64,
    blockhash,
    lastValidBlockHeight,
    pet: petLiveView(pet)
  });
});

function duelPublic(battle) {
  return {
    matchId:       battle.matchId,
    escrowAddress: battle.escrowAddress,
    wagerLamports: battle.wagerLamports,
    wagerSol:      battle.wagerLamports / 1e9,
    status:        battle.status,
    wallets:       battle.wallets,
    petIds:        battle.petIds,
    snapshots:     battle.snapshots,
    winner:        battle.winner,
    settleTxSig:   battle.settleTxSig,
    cancelTxSig:   battle.cancelTxSig,
    createdAt:     battle.createdAt,
    endedAt:       battle.endedAt
  };
}
