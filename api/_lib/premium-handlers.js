import { applyCors } from './cors.js';
import { verifyApplePremium } from './apple-premium.js';
import { verifyGooglePremium } from './google-premium.js';
import {
  BACKUP_BROWSER_LIMIT,
  hashBackupCode,
  makeBackupCode,
  makeLinkToken,
  makeSessionToken,
  premiumStillOpen,
  requireIssueSecret,
  requireUnlockSecret,
  trialReportIsPlausible,
  unlockLinkUrl,
  verifySignedToken,
} from './unlock-token.js';
import {
  backupStoreRequired,
  consumeLinkJti,
  redeemBackupBrowser,
  saveBackupCode,
} from './unlock-store.js';

function readIssueAuth(req) {
  const header = String(req.headers.authorization || '');
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return String(req.headers['x-pioneerpen-issue-secret'] || '').trim();
}

function secretsMatch(given, expected) {
  if (!given || !expected || given.length !== expected.length) return false;
  let out = 0;
  for (let i = 0; i < given.length; i += 1) {
    out |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return out === 0;
}

export async function confirmPremiumFromRequest(body, env = process.env, deps = {}) {
  const now = deps.now || Date.now();
  if (body?.appleSignedTransaction || body?.appleTransactionId) {
    return verifyApplePremium({
      signedTransaction: body.appleSignedTransaction,
      transactionId: body.appleTransactionId,
      env,
      fetchImpl: deps.fetchImpl || fetch,
      now,
    });
  }
  if (body?.googlePurchaseToken) {
    return verifyGooglePremium({
      purchaseToken: body.googlePurchaseToken,
      env,
      fetchImpl: deps.fetchImpl || fetch,
      now,
    });
  }
  if (body?.trial) {
    const trial = trialReportIsPlausible(body.trial, now);
    if (!trial.ok) return { ok: false, status: 403, error: trial.error };
    return { ok: true, premExp: trial.premExp, source: 'trial' };
  }
  return { ok: false, status: 400, error: 'Send an Apple transaction, a Google purchase token, or an As You Go trial report.' };
}

export async function handleIssue(req, res, env = process.env, deps = {}) {
  if (applyCors(req, res, { methods: 'POST, OPTIONS' })) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const issue = requireIssueSecret(env);
  if (!issue.ok) return res.status(issue.status).json({ error: issue.error });
  const unlock = requireUnlockSecret(env);
  if (!unlock.ok) return res.status(unlock.status).json({ error: unlock.error });

  if (!secretsMatch(readIssueAuth(req), issue.secret)) {
    return res.status(401).json({ error: 'Issue secret rejected' });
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
        source: confirmed.source,
      },
      env
    );
    return res.status(200).json({
      kind: 'backup',
      code,
      premExp: confirmed.premExp || 0,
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
    const hash = hashBackupCode(body.code, unlock.secret);
    const redeemed = await redeemBackupBrowser(hash, browserId, BACKUP_BROWSER_LIMIT, env);
    if (!redeemed.ok) {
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
