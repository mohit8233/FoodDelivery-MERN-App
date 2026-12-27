import crypto from 'crypto';
import { ApiError } from '../utils/helpers.js';

const SKIP_KEYS = new Set(['password', 'currentPassword', 'newPassword', 'otp', 'credential', 'token', 'razorpay_signature']);
const cleanString = (value) => value
  .replace(/<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
  .replace(/<\/?[a-z][^>]*>/gi, '')
  .replace(/\bon\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  .replace(/javascript\s*:/gi, '');
const clean = (value, key = '') => {
  if (typeof value === 'string') return SKIP_KEYS.has(key) ? value : cleanString(value);
  if (Array.isArray(value)) return value.map((v) => clean(v, key));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      // NoSQL operator / prototype-pollution keys never reach Mongoose queries.
      if (k.startsWith('$') || k.includes('.') || ['__proto__', 'constructor', 'prototype'].includes(k)) continue;
      out[k] = clean(v, k);
    }
    return out;
  }
  return value;
};
// Own sanitizer (no extra dependency): strips $-operator keys (NoSQL injection)
// and HTML/script markup from string inputs (stored-XSS defence in depth).
export const sanitizeInput = (req, res, next) => {
  if (req.path.includes('/payments/razorpay/webhook')) return next(); // raw-body signature check must see original payload
  if (req.body) req.body = clean(req.body);
  if (req.query) req.query = clean(req.query);
  if (req.params) req.params = clean(req.params);
  next();
};

export const timingSafeEqualStr = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

const cookieOpts = () => ({
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/api/auth'
});
export const issueCsrfToken = (res) => {
  const token = crypto.randomBytes(32).toString('hex');
  // Double-submit: cookie + same value returned in JSON (client keeps it in memory
  // and sends it as x-csrf-token; cross-origin JS cannot read this cookie).
  res.cookie('csrfToken', token, { ...cookieOpts(), httpOnly: false, maxAge: Number(process.env.REFRESH_TOKEN_DAYS || 7) * 24 * 60 * 60 * 1000 });
  return token;
};
export const csrfProtect = (req, res, next) => {
  const cookieToken = req.cookies?.csrfToken;
  const headerToken = req.headers['x-csrf-token'];
  if (!cookieToken || !timingSafeEqualStr(cookieToken, headerToken || '')) {
    return next(new ApiError(403, 'CSRF token missing or invalid. Reload the page and try again.'));
  }
  next();
};
export const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*\d).{8,}$/;
export const PASSWORD_MESSAGE = 'Password must be at least 8 characters with 1 uppercase letter and 1 number';
