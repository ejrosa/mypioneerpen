import { applyCors } from './cors.js';
import { verifyApplePremium } from './apple-premium.js';
import { verifyGooglePremium } from './google-premium.js';
import {
  BACKUP_BROWSER_LIMIT,
  BACKUP_CODE_TTL_SECONDS,
  hashBackupCode,
  makeBackupCode,
  makeLinkToken,
  makeSessionToken,
  premiumStillOpen,
  requireUnlockSecret,
  unlockLinkUrl,
  verifySignedToken,
} from './unlock-token.js';
import {
  backupStoreRequired,
  consumeLinkJti,
  hitIssueRateLimit,
  hitRedeemFailLimit,
  redeemAttemptsLimited,
  redeemBackupBrowser,
  saveBackupCode,
} from './unlock-store.js';

function requestIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || String(req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown');
}

export async function confirmPremiumFromRequest(body, env = process.env, deps = {}) {
  const now = deps.now || Date.now();
  if (body?.trial) {
    return {
      ok: false,
      status: 403,
      error: 'The on-device As You Go trial cannot unlock the website. A store subscription proof is required.',
    };
  }
  if (body?.appleSignedTransaction || body?.appleTransactionId) {
    const verify = deps.verifyApplePremium || verifyApplePremium;
    return verify({
      signedTransaction: body.appleSignedTransaction,
      transactionId: body.appleTransactionId,
      env,
      fetchImpl: deps.fetchImpl || fetch,
      now,
    });
  }
  if (body?.googlePurchaseToken) {
    const verify = deps.verifyGooglePremium || verifyGooglePremium;
    return verify({
      purchaseToken: body.googlePurchaseToken,
      env,
      fetchImpl: deps.fetchImpl || fetch,
      now,
    });
  }
  return {
    ok: false,
    status: 400,
    error: 'Send an Apple signed transaction, an Apple transaction id, or a Google Play purchase token.',
  };
}

export async function handleIssue(req, res, env = process.env, deps = {}) {
  if (applyCors(req, res, { methods: 'POST, OPTIONS' })) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const unlock = requireUnlockSecret(env);
  if (!unlock.ok) return res.status(unlock.status).json({ error: unlock.error });

  const rate = await hitIssueRateLimit(requestIp(req), env);
  if (rate.limited) {
    return res.status(429).json({ error: 'Too many unlock requests. Try again later.' });
  }

  const body = req.body || {};
  const kind = body.kind === 'backup' ? 'backup' : 'link';
  const confirmed = await confirmPremiumFromRequest(body, env, deps);
  if (!confirmed.ok) {
    return res.status(confirmed.status || 403).json({ error: confirmed.error });
  }

  const now = deps.now || Date.now();
  if (kind === 'backup') {
    if (backupStoreRequired(env)) {
      return res.status(503).json({
        error: 'Backup codes need durable unlock storage in production.',
      });
    }
    const code = makeBackupCode();
    const hash = hashBackupCode(code, unlock.secret);
    await saveBackupCode(
      hash,
      {
        premExp: confirmed.premExp || 0,
        browsers: [],
        createdAt: now,
        expiresAt: now + BACKUP_CODE_TTL_SECONDS * 1000,
        source: confirmed.source,
      },
      env
    );
    return res.status(200).json({
      kind: 'backup',
      code,
      premExp: confirmed.premExp || 0,
      expiresInSeconds: BACKUP_CODE_TTL_SECONDS,
      maxBrowsers: BACKUP_BROWSER_LIMIT,
    });
  }

  const link = makeLinkToken({ premExp: confirmed.premExp || 0, secret: unlock.secret, now });
  const origin = String(env.PIONEERPEN_PUBLIC_ORIGIN || 'https://mypioneerpen.vercel.app');
  return res.status(200).json({
    kind: 'link',
    token: link.token,
    url: unlockLinkUrl(link.token, origin),
    expiresInSeconds: 600,
    premExp: confirmed.premExp || 0,
  });
}

export async function handleRedeem(req, res, env = process.env, deps = {}) {
  if (applyCors(req, res, { methods: 'POST, OPTIONS' })) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const unlock = requireUnlockSecret(env);
  if (!unlock.ok) return res.status(unlock.status).json({ error: unlock.error });

  const body = req.body || {};
  const now = deps.now || Date.now();

  if (body.code) {
    if (backupStoreRequired(env)) {
      return res.status(503).json({
        error: 'Backup codes need durable unlock storage in production.',
      });
    }
    const browserId = String(body.browserId || '').trim();
    if (!browserId) {
      return res.status(400).json({ error: 'Missing browser id' });
    }
    const ip = requestIp(req);
    if (await redeemAttemptsLimited(ip, env)) {
      return res.status(429).json({ error: 'Too many backup-code attempts. Try again later.' });
    }
    const hash = hashBackupCode(body.code, unlock.secret);
    const redeemed = await redeemBackupBrowser(hash, browserId, env, now);
    if (!redeemed.ok) {
      const fails = await hitRedeemFailLimit(ip, env);
      if (fails.limited) {
        return res.status(429).json({ error: 'Too many backup-code attempts. Try again later.' });
      }
      return res.status(403).json({ error: redeemed.error });
    }
    if (!premiumStillOpen(redeemed.record.premExp, now)) {
      return res.status(403).json({ error: 'Premium has ended' });
    }
    const session = makeSessionToken({
      premExp: redeemed.record.premExp,
      secret: unlock.secret,
      source: 'backup',
      now,
    });
    return res.status(200).json({
      premium: true,
      session,
      premExp: redeemed.record.premExp || 0,
    });
  }

  const token = String(body.token || '').trim();
  const verified = verifySignedToken(token, unlock.secret, { now, expectedType: 'link' });
  if (!verified.ok) {
    return res.status(403).json({ error: verified.error });
  }
  const ttl = Math.max(1, Number(verified.payload.exp) - Math.floor(now / 1000));
  const consumed = await consumeLinkJti(verified.payload.jti, ttl, env);
  if (!consumed.ok) {
    return res.status(403).json({ error: 'This unlock link has already been used' });
  }
  const session = makeSessionToken({
    premExp: verified.payload.premExp,
    secret: unlock.secret,
    source: 'link',
    now,
  });
  return res.status(200).json({
    premium: true,
    session,
    premExp: verified.payload.premExp || 0,
  });
}

export async function handleStatus(req, res, env = process.env, deps = {}) {
  if (applyCors(req, res, { methods: 'POST, OPTIONS' })) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const unlock = requireUnlockSecret(env);
  if (!unlock.ok) return res.status(unlock.status).json({ error: unlock.error });
  const session = String((req.body || {}).session || '').trim();
  const verified = verifySignedToken(session, unlock.secret, {
    now: deps.now || Date.now(),
    expectedType: 'session',
  });
  if (!verified.ok) {
    return res.status(200).json({ premium: false, error: verified.error });
  }
  return res.status(200).json({
    premium: true,
    premExp: verified.payload.premExp || 0,
  });
}
