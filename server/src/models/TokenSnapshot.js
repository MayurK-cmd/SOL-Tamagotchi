import mongoose from 'mongoose';

const tokenSnapshotSchema = new mongoose.Schema({
  tokenId: { type: String, required: true, index: true },
  ts: { type: Date, default: Date.now, index: true },
  price: Number,
  change24h: Number,   // percent
  volume24h: Number,   // usd
  liquidity: Number,   // usd, onchain pool reserve (0 if unknown)
  volatility: Number   // std dev of hourly returns (percent), 0 if unknown
});

export const TokenSnapshot = mongoose.model('TokenSnapshot', tokenSnapshotSchema);
