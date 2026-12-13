import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  // Canonical base58, exact case. NEVER lowercase (case-sensitive encoding).
  wallet: { type: String, required: true, unique: true },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: Date,
  // Saved per wallet so they follow the player across devices and re-logins.
  preferences: {
    musicEnabled: { type: Boolean, default: true }
  },
  // Web Push subscription (endpoint + keys). One per wallet (last wins).
  pushSubscription: { type: mongoose.Schema.Types.Mixed, default: null }
});

export const User = mongoose.model('User', userSchema);
