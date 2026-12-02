import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  wallet: { type: String, required: true, unique: true, lowercase: true },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: Date
});

export const User = mongoose.model('User', userSchema);
