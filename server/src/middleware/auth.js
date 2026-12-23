import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { COOKIE, readCookie } from './security.js';
import { User } from '../models/User.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role, name: user.name, tv: user.tokenVersion ?? 0 }, config.jwtSecret, { expiresIn: '7d' });
}

export function verifyToken(token) {
  try {
    const p = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    return { id: p.sub, role: p.role, name: p.name, tv: p.tv ?? 0 }; // tokens from before `tv` existed count as version 0
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  // The mobile app sends a bearer token; the web app sends an HttpOnly cookie.
  const token = header.startsWith('Bearer ') ? header.slice(7) : readCookie(req, COOKIE);
  const user = token ? verifyToken(token) : null;
  if (!user) return res.status(401).json({ error: 'Login required' });
  // A password reset raises the account's tokenVersion: tokens issued before it stop working. Other accounts are untouched.
  const current = await User.findById(user.id, { tokenVersion: 1 }).lean();
  if (!current || (current.tokenVersion ?? 0) !== user.tv) return res.status(401).json({ error: 'Login required' });
  req.user = user;
  next();
}

export const requireRole = (role) => (req, res, next) =>
  req.user?.role === role ? next() : res.status(403).json({ error: 'Not allowed' });
