import mongoose from 'mongoose';

const nonceSchema = new mongoose.Schema({
  wallet: { type: String, required: true }, // canonical base58, exact case
  nonce: { type: String, required: true, unique: true },
  issuedAt: { type: String, required: true },     // ISO string, included in the signed message
  used: { type: Boolean, default: false },         // set atomically on first verify
  expiresAt: { type: Date, required: true }
});

// Auto-remove expired nonces.
nonceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Nonce = mongoose.model('Nonce', nonceSchema);
