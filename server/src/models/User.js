import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  wallet: { type: String, required: true, unique: true, lowercase: true },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: Date,
  // Saved per wallet so they follow the player across devices and re-logins.
  preferences: {
    musicEnabled: { type: Boolean, default: true }
  }
});

export const User = mongoose.model('User', userSchema);
