import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const COOKIE = 'kb_session';
const WEEK_S = 7 * 24 * 3600;

export function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

// HttpOnly keeps the token out of reach of page scripts. SameSite=Strict stops other sites from sending it.
export function setSession(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${WEEK_S}${secure}`);
}

export function clearSession(res) {
  res.append('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

// CSRF: a request that carries the session cookie and changes data must come from this site.
// Bearer-token clients (the mobile app) send no cookie, so they are not affected.
export function originGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.headers.authorization) return next();
  const origin = req.headers.origin;
  const crossSite = origin ? new URL(origin).host !== req.headers.host : req.headers['sec-fetch-site'] === 'cross-site';
  return crossSite ? res.status(403).json({ error: 'Cross-site request refused' }) : next();
}

// The one inline script (the theme switch in index.html) is allowed by its hash, so CSP can ban every other inline script.
function inlineScriptHashes(clientDist) {
  try {
    const html = fs.readFileSync(path.join(clientDist, 'index.html'), 'utf8');
    return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`);
  } catch {
    return [];
  }
}

export function securityHeaders(clientDist) {
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${inlineScriptHashes(clientDist).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // React sets style attributes
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    "media-src 'self' blob:",
    "connect-src 'self' ws: wss: https://fonts.googleapis.com https://fonts.gstatic.com", // the service worker fetches fonts too
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
  return (_req, res, next) => {
    res.set({
      'Content-Security-Policy': csp,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), geolocation=(), payment=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      ...(process.env.NODE_ENV === 'production' ? { 'Strict-Transport-Security': 'max-age=15552000; includeSubDomains' } : {}),
    });
    res.removeHeader('X-Powered-By');
    next();
  };
}
