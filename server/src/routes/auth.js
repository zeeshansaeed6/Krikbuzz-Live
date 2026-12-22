import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

const publicUser = (u) => ({ id: String(u._id), email: u.email, name: u.name, role: u.role });
const isEmail = (s) => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// Signup always creates a fan. Admin is only ever seeded from env.
authRouter.post('/signup', async (req, res) => {
  const { email, password, name } = req.body || {};
  if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email' });
  if (typeof password !== 'string' || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (typeof name !== 'string' || !name.trim() || name.length > 40) return res.status(400).json({ error: 'Enter a name (max 40 characters)' });

  try {
    const user = await User.create({ email, name, passwordHash: await bcrypt.hash(password, 10), role: 'fan' });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'That email is already registered' });
    throw err;
  }
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const user = isEmail(email) && typeof password === 'string' ? await User.findOne({ email: email.toLowerCase() }) : null;
  // Same message for unknown email and wrong password so emails can't be probed.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: signToken(user), user: publicUser(user) });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ error: 'Login required' });
  res.json({ user: publicUser(user) });
});
