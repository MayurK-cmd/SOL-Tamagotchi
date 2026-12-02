import mongoose from 'mongoose';

const nonceSchema = new mongoose.Schema({
  wallet: { type: String, required: true, lowercase: true },
  nonce: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true }
});

// Auto-remove expired nonces.
nonceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Nonce = mongoose.model('Nonce', nonceSchema);
