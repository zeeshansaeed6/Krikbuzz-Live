import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { setSession, clearSession } from '../middleware/security.js';
import { clientIp } from '../middleware/clientIp.js';
import { createRateLimiter } from '../services/rateLimit.js';
import { verifyTotp } from '../services/totp.js';
import { config } from '../config.js';

const COST = 12;
const RESET_TTL_MS = 15 * 60_000;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
// The same answer whether or not the account exists, so the form cannot be used to find accounts.
export const FORGOT_RESPONSE = { ok: true, message: 'If an account exists for that email, we have sent a link to reset the password. It expires in 15 minutes.' };
// A real hash to compare against when the email is unknown, so a wrong email and a wrong password take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', COST);

export function authRouter({
  rateLimit = { max: 10, windowMs: 15 * 60_000 }, adminTotpSecret = config.adminTotpSecret,
  mailer = null, appUrl = config.appUrl,
  resetLimits = { perClient: { max: 5, windowMs: 15 * 60_000 }, perEmail: { max: 3, windowMs: 60 * 60_000 } },
} = {}) {
  const router = Router();
  const limiter = createRateLimiter(rateLimit);
  const forgotPerClient = createRateLimiter(resetLimits.perClient);
  const forgotPerEmail = createRateLimiter(resetLimits.perEmail);
  setInterval(() => [limiter, forgotPerClient, forgotPerEmail].forEach((l) => l.sweep()), 5 * 60_000).unref();
  // Per address and per account, so one address cannot spray many accounts and many addresses cannot hammer one account.
  const throttle = (res, ...keys) => {
    const wait = Math.max(...keys.map((k) => limiter.take(k)));
    if (!wait) return false;
    res.set('Retry-After', String(Math.ceil(wait / 1000)));
    res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
    return true;
  };

  const tooMany = (res, wait) => {
    res.set('Retry-After', String(Math.ceil(wait / 1000)));
    res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  };
  const passwordProblem = (p) => (typeof p !== 'string' || p.length < 8 || p.length > 128 ? 'Password must be 8 to 128 characters' : null);

  const publicUser = (u) => ({ id: String(u._id), email: u.email, name: u.name, role: u.role });
  const isEmail = (s) => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

  // Signup always creates a fan. Admin is only ever seeded from env.
  router.post('/signup', async (req, res) => {
    if (throttle(res, `signup:${clientIp(req)}`)) return;
    const { email, password, name } = req.body || {};
    if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email' });
    if (passwordProblem(password)) return res.status(400).json({ error: passwordProblem(password) });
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

  // Answers at once and the same way for every email; the lookup and the email happen afterwards, in the background,
  // so neither the answer nor its timing tells whether the account exists.
  router.post('/forgot-password', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!isEmail(email) || email.length > 200) return res.status(400).json({ error: 'Enter a valid email' });
    const wait = Math.max(forgotPerClient.take(`forgot:${clientIp(req)}`), forgotPerEmail.take(`forgot:${email}`));
    if (wait) return tooMany(res, wait);
    res.status(202).json(FORGOT_RESPONSE);
    setImmediate(() => sendResetEmail(email).catch((err) => console.error('password reset email failed:', err.message)));
  });

  async function sendResetEmail(email) {
    if (!mailer?.enabled || !appUrl) return console.warn('password reset requested, but email is not set up (RESEND_API_KEY, MAIL_FROM, APP_URL)');
    const user = await User.findOne({ email });
    if (!user || user.role === 'admin') return; // the admin password comes from the server's environment
    const token = crypto.randomBytes(32).toString('base64url');
    await User.updateOne({ _id: user._id }, { $set: { resetTokenHash: sha256(token), resetExpiresAt: new Date(Date.now() + RESET_TTL_MS) } });
    // The token rides after "#": browsers never send that part to a server, so it stays out of request logs.
    const link = `${appUrl}/reset-password#token=${token}`;
    const outcome = await mailer.send({
      to: user.email,
      subject: 'Reset your Krikbuzz Live password',
      text: `Someone asked to reset the password for your Krikbuzz Live account.\n\nSet a new password here (the link works once and expires in 15 minutes):\n${link}\n\nIf it wasn't you, ignore this email and your password stays the same.`,
      html: `<p>Someone asked to reset the password for your Krikbuzz Live account.</p><p><a href="${link}">Set a new password</a>. The link works once and expires in 15 minutes.</p><p>If it wasn't you, ignore this email and your password stays the same.</p>`,
    });
    if (outcome === 'capped') console.warn('password reset email not sent: the daily email cap is reached');
  }

  router.post('/reset-password', async (req, res) => {
    const wait = limiter.take(`reset:${clientIp(req)}`);
    if (wait) return tooMany(res, wait);
    const { token, password } = req.body || {};
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) return res.status(400).json({ error: 'This reset link is not valid or has expired. Ask for a new one.' });
    if (passwordProblem(password)) return res.status(400).json({ error: passwordProblem(password) });
    const passwordHash = await bcrypt.hash(password, COST);
    // One atomic update: only an unexpired token matches, it is removed as it is used (so it works once),
    // and tokenVersion goes up so every login token issued before the reset stops working.
    const user = await User.findOneAndUpdate(
      { resetTokenHash: sha256(token), resetExpiresAt: { $gt: new Date() } },
      { $set: { passwordHash }, $unset: { resetTokenHash: 1, resetExpiresAt: 1 }, $inc: { tokenVersion: 1 } },
    );
    if (!user) return res.status(400).json({ error: 'This reset link is not valid or has expired. Ask for a new one.' });
    clearSession(res);
    res.json({ ok: true });
  });

  router.post('/logout', (_req, res) => {
    clearSession(res);
    res.json({ ok: true });
  });

  return router;
}
