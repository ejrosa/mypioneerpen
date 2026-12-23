// Signed PioneerPen unlock tokens. HMAC-SHA256, no third-party JWT library.
// Format: v1.<base64url(json payload)>.<base64url(hmac)>

import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';

export const TOKEN_PREFIX = 'v1';
export const LINK_TTL_SECONDS = 10 * 60;
export const BACKUP_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const BACKUP_CODE_LENGTH = 8;
export const BACKUP_BROWSER_LIMIT = 3;
export const PREMIUM_PRODUCT_ID = 'com.ejrosa.asyougo.premium.yearly';
export const TRIAL_MAX_MS = 90 * 24 * 60 * 60 * 1000;
export const TRIAL_SKEW_MS = 2 * 24 * 60 * 60 * 1000;

export function isProductionEnv(env = process.env) {
  return env.VERCEL_ENV === 'production' || env.NODE_ENV === 'production';
}

export function unlockSecret(env = process.env) {
  return String(env.PIONEERPEN_UNLOCK_SECRET || '').trim();
}

export function issueSecret(env = process.env) {
  return String(env.PIONEERPEN_ISSUE_SECRET || '').trim();
}

export function requireUnlockSecret(env = process.env) {
  const secret = unlockSecret(env);
  if (secret) return { ok: true, secret };
  if (isProductionEnv(env)) {
    return { ok: false, status: 503, error: 'Unlock signing is not configured.' };
  }
  return { ok: true, secret: 'dev-only-pioneerpen-unlock-secret' };
}

export function requireIssueSecret(env = process.env) {
  const secret = issueSecret(env);
  if (secret) return { ok: true, secret };
  if (isProductionEnv(env)) {
    return { ok: false, status: 503, error: 'Unlock issuing is not configured.' };
  }
  return { ok: true, secret: 'dev-only-pioneerpen-issue-secret' };
}

export function base64url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input));
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64urlDecode(text) {
  const padded = String(text).replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  return Buffer.from(padded + pad, 'base64');
}

export function signPayload(payload, secret) {
  const body = base64url(JSON.stringify(payload));
  const sig = base64url(createHmac('sha256', secret).update(`${TOKEN_PREFIX}.${body}`).digest());
  return `${TOKEN_PREFIX}.${body}.${sig}`;
}

export function verifySignedToken(token, secret, { now = Date.now(), expectedType } = {}) {
  if (!token || typeof token !== 'string') {
    return { ok: false, error: 'Missing token' };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== TOKEN_PREFIX) {
    return { ok: false, error: 'Malformed token' };
  }
  const [, body, sig] = parts;
  const expected = base64url(createHmac('sha256', secret).update(`${TOKEN_PREFIX}.${body}`).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, error: 'Invalid signature' };
  }
  let payload;
  try {
    payload = JSON.parse(base64urlDecode(body).toString('utf8'));
  } catch {
    return { ok: false, error: 'Malformed payload' };
  }
  if (expectedType && payload.typ !== expectedType) {
    return { ok: false, error: 'Wrong token type' };
  }
  if (payload.exp && Number(payload.exp) * 1000 <= now) {
    return { ok: false, error: 'Token expired' };
  }
  if (!premiumStillOpen(payload.premExp, now)) {
    return { ok: false, error: 'Premium has ended' };
  }
  return { ok: true, payload };
}

export function premiumStillOpen(premExp, now = Date.now()) {
  const end = Number(premExp);
  if (!Number.isFinite(end) || end <= 0) return true;
  return end > now;
}

export function newId(bytes = 16) {
  return base64url(randomBytes(bytes));
}

export function makeLinkToken({ premExp, secret, now = Date.now(), jti = newId() }) {
  const iat = Math.floor(now / 1000);
  return {
    jti,
    token: signPayload(
      {
        v: 1,
        typ: 'link',
        jti,
        iat,
        exp: iat + LINK_TTL_SECONDS,
        premExp: Number(premExp) || 0,
      },
      secret
    ),
  };
}

export function makeSessionToken({ premExp, secret, source, now = Date.now() }) {
  const iat = Math.floor(now / 1000);
  const prem = Number(premExp) || 0;
  const exp = prem > 0 ? Math.floor(prem / 1000) : iat + 400 * 24 * 60 * 60;
  return signPayload(
    {
      v: 1,
      typ: 'session',
      iat,
      exp,
      premExp: prem,
      src: source || 'link',
    },
    secret
  );
}

export function makeBackupCode(random = randomBytes) {
  const bytes = random(BACKUP_CODE_LENGTH);
  let raw = '';
  for (let i = 0; i < BACKUP_CODE_LENGTH; i += 1) {
    raw += BACKUP_CODE_ALPHABET[bytes[i] % BACKUP_CODE_ALPHABET.length];
  }
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export function normalizeBackupCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function hashBackupCode(code, secret) {
  return createHmac('sha256', secret).update(normalizeBackupCode(code)).digest('hex');
}

export function trialReportIsPlausible(trial, now = Date.now()) {
  if (!trial || typeof trial !== 'object') return { ok: false, error: 'Missing trial report' };
  const startedAt = Number(trial.startedAt);
  const expiresAt = Number(trial.expiresAt);
  if (!Number.isFinite(startedAt) || !Number.isFinite(expiresAt)) {
    return { ok: false, error: 'Trial dates are missing' };
  }
  if (expiresAt <= now) return { ok: false, error: 'Trial has ended' };
  if (startedAt > now + 5 * 60 * 1000) return { ok: false, error: 'Trial start is in the future' };
  const duration = expiresAt - startedAt;
  if (duration <= 0 || duration > TRIAL_MAX_MS + TRIAL_SKEW_MS) {
    return { ok: false, error: 'Trial length is not the As You Go trial' };
  }
  return { ok: true, premExp: expiresAt };
}

export function unlockLinkUrl(token, origin = 'https://mypioneerpen.vercel.app') {
  return `${origin.replace(/\/$/, '')}/?unlock=${encodeURIComponent(token)}`;
}
