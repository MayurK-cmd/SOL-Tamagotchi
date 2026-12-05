import mongoose from 'mongoose';

const petSchema = new mongoose.Schema({
  owner: { type: String, required: true, index: true, lowercase: true },
  name: { type: String, required: true, trim: true, maxlength: 20 },
  species: { type: String, required: true, enum: ['blob', 'cat', 'frog', 'ghost'] },
  tokens: {
    type: [
      {
        id: { type: String, required: true },      // CoinGecko coin id
        symbol: String,
        chain: { type: String, default: 'solana' },
        address: String,                           // on-chain contract (optional)
        thumb: String                              // logo URL from CoinGecko search (optional)
      }
    ],
    validate: (v) => v.length <= 3
  },
  xp: { type: Number, default: 0, min: 0 },
  xpToday: { type: Number, default: 0, min: 0 }, // XP gained today (resets daily)
  stage: { type: String, default: 'egg' },
  mood: { type: String, default: 'calm', enum: ['happy', 'calm', 'sad', 'sick'] },
  health: { type: Number, default: 100, min: 0, max: 100 },
  status: { type: String, default: 'alive', enum: ['alive', 'dead'] },
  deathReason: String,
  lastUpdated: { type: Date, default: Date.now },
  lastXpDate: String // 'YYYY-MM-DD' - to cap XP per day
});

export const Pet = mongoose.model('Pet', petSchema);
