import mongoose from 'mongoose';

const battleSchema = new mongoose.Schema({
  matchId: { type: String, required: true, unique: true }, // random hex id
  // On-chain match PDA address (base58).
  escrowAddress: { type: String, default: '' },
  // Wallets of the two players (canonical base58, exact case — never lowercase).
  wallets: {
    a: { type: String, required: true }, // creator
    b: { type: String, default: '' }     // joiner
  },
  // Pet IDs for each side.
  petIds: {
    a: String,
    b: String
  },
  // Snapshots at duel-start (from buildSnapshot).
  snapshots: {
    a: { type: mongoose.Schema.Types.Mixed },
    b: { type: mongoose.Schema.Types.Mixed }
  },
  wagerLamports: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['funding', 'active', 'done', 'draw', 'cancelled'],
    default: 'funding'
  },
  winner: { type: String, default: null }, // wallet address of winner, or null
  // Solana tx signatures for settle/cancel.
  settleTxSig: { type: String, default: '' },
  cancelTxSig: { type: String, default: '' },
  // Battle log and final state.
  state: { type: mongoose.Schema.Types.Mixed, default: {} },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  endedAt: { type: Date, default: null }
});

battleSchema.index({ 'wallets.a': 1, status: 1 });
battleSchema.index({ 'wallets.b': 1, status: 1 });

export const Battle = mongoose.model('Battle', battleSchema);
