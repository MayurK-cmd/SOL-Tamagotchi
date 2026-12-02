import jwt from 'jsonwebtoken';
import { config } from '../config.js';

// Reads the JWT from the httpOnly cookie, sets req.wallet.
export function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.wallet = payload.wallet;
    next();
  } catch {
    return res.status(401).json({ error: 'Bad or expired session' });
  }
}
