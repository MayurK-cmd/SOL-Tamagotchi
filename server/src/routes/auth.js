import { Router } from 'express';
import cookieParser from 'cookie-parser';
import { config } from '../config.js';
import { createNonce, verifyWallet, signMessageText } from '../services/authService.js';

export const authRouter = Router();
authRouter.use(cookieParser());

// Step 1: get a one-time nonce for the wallet.
authRouter.get('/auth/nonce', async (req, res) => {
  const wallet = String(req.query.wallet || '').trim();
  if (!wallet || wallet.length < 32 || wallet.length > 44) {
    return res.status(400).json({ error: 'wallet query param required (base58 address)' });
  }
  const { nonce, issuedAt } = await createNonce(wallet);
  const message = signMessageText(nonce, issuedAt);
  res.json({ nonce, issuedAt, message });
});

// Step 2: verify the signature, set the session cookie.
authRouter.post('/auth/verify', async (req, res) => {
  const { wallet, nonce, signature } = req.body || {};
  if (!wallet || !nonce || !signature) {
    return res.status(400).json({ error: 'wallet, nonce and signature required' });
  }
  const result = await verifyWallet({ wallet, nonce, signature });
  if (!result.ok) return res.status(401).json({ error: result.error });
  res.cookie('token', result.token, {
    httpOnly: true,
    sameSite: config.auth.cookieSameSite,
    secure: config.auth.cookieSameSite === 'none',
    maxAge: 7 * 24 * 3600 * 1000
  });
  res.json({ ok: true, wallet: result.user.wallet });
});

// Sign out: clear the session cookie. Safe to call when not signed in.
authRouter.post('/auth/logout', (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: config.auth.cookieSameSite,
    secure: config.auth.cookieSameSite === 'none'
  });
  res.json({ ok: true });
});
