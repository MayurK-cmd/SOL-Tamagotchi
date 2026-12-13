import mongoose from 'mongoose';

// One token in one named slot. Slots: core, needs, special.
const slotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true }, // CoinGecko coin id
    symbol: String,
    chain: { type: String, default: '' }, // CoinGecko coin's home chain if known; any chain allowed
    address: String, // on-chain contract, optional
    thumb: String
  },
  { _id: false }
);

const petSchema = new mongoose.Schema({
  // Canonical base58 wallet, exact case (never lowercase — see authService).
  owner: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 20 },
  species: { type: String, required: true, enum: ['cat', 'dog', 'turtle', 'fox'] },
  // Named token slots (GAME_LOGIC section 1). Legacy `tokens` migrated on read.
  slots: {
    core: { type: slotSchema, default: null },
    needs: { type: slotSchema, default: null },
    special: { type: slotSchema, default: null }
  },
  tokens: { type: [slotSchema], default: [] }, // legacy field, kept for migration
  // Care loop needs, each 0-100.
  needs: {
    hunger: { type: Number, default: 90, min: 0, max: 100 },
    energy: { type: Number, default: 90, min: 0, max: 100 },
    hygiene: { type: Number, default: 90, min: 0, max: 100 },
    happiness: { type: Number, default: 90, min: 0, max: 100 }
  },
  carePoints: { type: Number, default: 0, min: 0 },
  xp: { type: Number, default: 0, min: 0 }, // kept: market mood history
  xpToday: { type: Number, default: 0, min: 0 },
  stage: { type: String, default: 'egg' },
  mood: { type: String, default: 'calm', enum: ['happy', 'calm', 'sad', 'sick'] },
  health: { type: Number, default: 100, min: 0, max: 100 },
  status: { type: String, default: 'alive', enum: ['alive', 'dead'] },
  deathReason: String,
  lastUpdated: { type: Date, default: Date.now },
  lastXpDate: String,
  needsUpdatedAt: { type: Date, default: Date.now },
  lastSeenAt: { type: Date, default: Date.now },
  taskCooldowns: {
    feed: { type: Date, default: null },
    play: { type: Date, default: null },
    clean: { type: Date, default: null },
    rest: { type: Date, default: null },
    hatch: { type: Date, default: null }
  },
  restingUntil: { type: Date, default: null },
  reviveFeeds: { type: Number, default: 0 }, // feeds since death (3 = revive)
  isDemo: { type: Boolean, default: false },   // demo pets are excluded from real rankings
  atRiskWarnings: { type: mongoose.Schema.Types.Mixed, default: [] } // [{ tokenId, symbol, reason, dropPct, firedAt }]
});

// Helper: slots as a flat object keyed by name.
petSchema.methods.slotList = function () {
  return ['core', 'needs', 'special']
    .map(name => ({ name, token: this.slots?.[name] || null }))
    .filter(s => s.token);
};

export const Pet = mongoose.model('Pet', petSchema);
