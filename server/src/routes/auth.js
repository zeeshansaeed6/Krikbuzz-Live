import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { setSession, clearSession } from '../middleware/security.js';
import { clientIp } from '../middleware/clientIp.js';
import { createRateLimiter } from '../services/rateLimit.js';
import { verifyTotp } from '../services/totp.js';
import { config } from '../config.js';

const COST = 12;
// A real hash to compare against when the email is unknown, so a wrong email and a wrong password take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', COST);

export function authRouter({ rateLimit = { max: 10, windowMs: 15 * 60_000 }, adminTotpSecret = config.adminTotpSecret } = {}) {
  const router = Router();
  const limiter = createRateLimiter(rateLimit);
  setInterval(() => limiter.sweep(), 5 * 60_000).unref();
  // Per address and per account, so one address cannot spray many accounts and many addresses cannot hammer one account.
  const throttle = (res, ...keys) => {
    const wait = Math.max(...keys.map((k) => limiter.take(k)));
    if (!wait) return false;
    res.set('Retry-After', String(Math.ceil(wait / 1000)));
    res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
    return true;
  };

  const publicUser = (u) => ({ id: String(u._id), email: u.email, name: u.name, role: u.role });
  const isEmail = (s) => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

  // Signup always creates a fan. Admin is only ever seeded from env.
  router.post('/signup', async (req, res) => {
    if (throttle(res, `signup:${clientIp(req)}`)) return;
    const { email, password, name } = req.body || {};
    if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email' });
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) return res.status(400).json({ error: 'Password must be 8 to 128 characters' });
    if (typeof name !== 'string' || !name.trim() || name.length > 40) return res.status(400).json({ error: 'Enter a name (max 40 characters)' });

    try {
      const user = await User.create({ email, name, passwordHash: await bcrypt.hash(password, COST), role: 'fan' });
      const token = signToken(user);
      setSession(res, token);
      res.status(201).json({ token, user: publicUser(user) });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: 'That email is already registered' });
      throw err;
    }
  });

  router.post('/login', async (req, res) => {
    const { email, password, code } = req.body || {};
    if (throttle(res, `login:${clientIp(req)}`, `login:${String(email).toLowerCase().slice(0, 100)}`)) return;
    const user = isEmail(email) && typeof password === 'string' ? await User.findOne({ email: email.toLowerCase() }) : null;
    // Same message for unknown email and wrong password so emails can't be probed.
    const ok = await bcrypt.compare(typeof password === 'string' ? password : '', user ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'Wrong email or password' });
    if (user.role === 'admin' && adminTotpSecret && !verifyTotp(adminTotpSecret, code)) {
      return res.status(401).json({ error: code ? 'That code is wrong or expired' : 'Enter the 6-digit code from your authenticator app', mfa: true });
    }
    const token = signToken(user);
    setSession(res, token);
    res.json({ token, user: publicUser(user) });
  });

  router.get('/me', requireAuth, async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ error: 'Login required' });
    res.json({ user: publicUser(user) });
  });

  router.post('/logout', (_req, res) => {
    clearSession(res);
    res.json({ ok: true });
  });

  return router;
}
