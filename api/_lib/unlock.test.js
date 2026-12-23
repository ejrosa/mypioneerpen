import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKUP_BROWSER_LIMIT,
  makeLinkToken,
  makeSessionToken,
  requireUnlockSecret,
  signPayload,
  unlockLinkUrl,
  verifySignedToken,
} from './unlock-token.js';
import { handleIssue, handleRedeem, handleStatus } from './premium-handlers.js';
import { ISSUE_RATE_LIMIT, REDEEM_FAIL_LIMIT, resetMemoryStore } from './unlock-store.js';
import { BACKUP_CODE_TTL_SECONDS } from './unlock-token.js';
import { verifyApplePremium } from './apple-premium.js';
import { verifyGooglePremium } from './google-premium.js';

const SECRET = 'test-unlock-secret';

function env(extra = {}) {
  return {
    PIONEERPEN_UNLOCK_SECRET: SECRET,
    NODE_ENV: 'test',
    ...extra,
  };
}

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(key, value) {
      this.headers[key] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

const appleOk = {
  verifyApplePremium: async () => ({ ok: true, premExp: Date.now() + 10 * 86400000, source: 'apple' }),
};

test('a signed link token verifies and a tampered token does not', () => {
  const { token } = makeLinkToken({ premExp: Date.now() + 86400000, secret: SECRET });
  const ok = verifySignedToken(token, SECRET, { expectedType: 'link' });
  assert.equal(ok.ok, true);
  const bad = verifySignedToken(token.slice(0, -2) + 'aa', SECRET, { expectedType: 'link' });
  assert.equal(bad.ok, false);
});

test('an expired Premium end date rejects the token', () => {
  const token = signPayload(
    { v: 1, typ: 'session', iat: 1, exp: Math.floor(Date.now() / 1000) + 3600, premExp: Date.now() - 1000 },
    SECRET
  );
  const result = verifySignedToken(token, SECRET, { expectedType: 'session' });
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Premium has ended');
});

test('production fails closed when the unlock secret is missing', () => {
  const missingUnlock = requireUnlockSecret({ VERCEL_ENV: 'production' });
  assert.equal(missingUnlock.ok, false);
});

test('issue, redeem, and single-use link pass without an issue secret', async () => {
  resetMemoryStore();
  const issueRes = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: {},
      body: {
        kind: 'link',
        appleSignedTransaction: 'header.payload.sig',
      },
    },
    issueRes,
    env(),
    appleOk
  );
  assert.equal(issueRes.statusCode, 200);
  assert.match(issueRes.body.url, /^https:\/\/mypioneerpen\.vercel\.app\/\?unlock=/);
  assert.equal(unlockLinkUrl(issueRes.body.token), issueRes.body.url);
  assert.equal(issueRes.body.expiresInSeconds, 600);

  const redeemRes = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { token: issueRes.body.token } },
    redeemRes,
    env()
  );
  assert.equal(redeemRes.statusCode, 200);
  assert.equal(redeemRes.body.premium, true);

  const reuse = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { token: issueRes.body.token } },
    reuse,
    env()
  );
  assert.equal(reuse.statusCode, 403);

  const status = mockRes();
  await handleStatus(
    { method: 'POST', headers: {}, body: { session: redeemRes.body.session } },
    status,
    env()
  );
  assert.equal(status.body.premium, true);
});

test('a backup code unlocks only the first browser and expires after 30 minutes', async () => {
  resetMemoryStore();
  const issueRes = mockRes();
  const premExp = Date.now() + 10 * 86400000;
  await handleIssue(
    {
      method: 'POST',
      headers: {},
      body: {
        kind: 'backup',
        googlePurchaseToken: 'play-token',
      },
    },
    issueRes,
    env(),
    {
      verifyGooglePremium: async () => ({ ok: true, premExp, source: 'google' }),
    }
  );
  assert.equal(issueRes.statusCode, 200);
  assert.match(issueRes.body.code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(issueRes.body.maxBrowsers, BACKUP_BROWSER_LIMIT);
  assert.equal(issueRes.body.expiresInSeconds, BACKUP_CODE_TTL_SECONDS);

  const first = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { code: issueRes.body.code, browserId: 'browser-a' } },
    first,
    env()
  );
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.premExp, premExp);

  const same = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { code: issueRes.body.code, browserId: 'browser-a' } },
    same,
    env()
  );
  assert.equal(same.statusCode, 200);

  const other = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { code: issueRes.body.code, browserId: 'browser-b' } },
    other,
    env()
  );
  assert.equal(other.statusCode, 403);
  assert.match(other.body.error, /another browser/);

  const expiredIssue = mockRes();
  const issuedAt = Date.now();
  await handleIssue(
    { method: 'POST', headers: {}, body: { kind: 'backup', appleTransactionId: '1001' } },
    expiredIssue,
    env(),
    { ...appleOk, now: issuedAt }
  );
  const expired = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { code: expiredIssue.body.code, browserId: 'browser-c' } },
    expired,
    env(),
    { now: issuedAt + BACKUP_CODE_TTL_SECONDS * 1000 + 1 }
  );
  assert.equal(expired.statusCode, 403);
});

test('production backup codes fail closed without durable storage', async () => {
  const res = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: {},
      body: { kind: 'backup', appleTransactionId: '1001' },
    },
    res,
    env({ VERCEL_ENV: 'production' }),
    appleOk
  );
  assert.equal(res.statusCode, 503);
});

test('issue rejects missing, trial, and invalid store proof', async () => {
  resetMemoryStore();
  const missing = mockRes();
  await handleIssue(
    { method: 'POST', headers: {}, body: { kind: 'link' } },
    missing,
    env()
  );
  assert.equal(missing.statusCode, 400);

  const trial = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: {},
      body: { kind: 'link', trial: { startedAt: Date.now(), expiresAt: Date.now() + 86400000 } },
    },
    trial,
    env()
  );
  assert.equal(trial.statusCode, 403);

  const invalid = mockRes();
  await handleIssue(
    { method: 'POST', headers: {}, body: { kind: 'link', appleTransactionId: 'bad' } },
    invalid,
    env(),
    { verifyApplePremium: async () => ({ ok: false, status: 403, error: 'Transaction is not As You Go Premium' }) }
  );
  assert.equal(invalid.statusCode, 403);
});

test('wrong backup-code attempts are limited', async () => {
  resetMemoryStore();
  for (let i = 0; i < REDEEM_FAIL_LIMIT; i += 1) {
    const res = mockRes();
    await handleRedeem(
      {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.10' },
        body: { code: 'ZZZZ-ZZZZ', browserId: 'guesser' },
      },
      res,
      env()
    );
    assert.equal(res.statusCode, 403);
  }
  const blocked = mockRes();
  await handleRedeem(
    {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.10' },
      body: { code: 'ZZZZ-ZZZZ', browserId: 'guesser' },
    },
    blocked,
    env()
  );
  assert.equal(blocked.statusCode, 429);
});

test('issue requests are rate limited', async () => {
  resetMemoryStore();
  for (let i = 0; i < ISSUE_RATE_LIMIT; i += 1) {
    const res = mockRes();
    await handleIssue(
      { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.9' }, body: { kind: 'link' } },
      res,
      env()
    );
    assert.equal(res.statusCode, 400);
  }
  const blocked = mockRes();
  await handleIssue(
    { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.9' }, body: { kind: 'link' } },
    blocked,
    env()
  );
  assert.equal(blocked.statusCode, 429);
});

test('Apple and Google verification fail closed without credentials', async () => {
  const apple = await verifyApplePremium({ transactionId: '1', env: { VERCEL_ENV: 'production' } });
  const google = await verifyGooglePremium({ purchaseToken: 'tok', env: { VERCEL_ENV: 'production' } });
  assert.equal(apple.ok, false);
  assert.equal(apple.status, 503);
  assert.equal(google.ok, false);
  assert.equal(google.status, 503);
});

test('a session token is bound to the Premium end date', () => {
  const premExp = Date.now() + 5000;
  const session = makeSessionToken({ premExp, secret: SECRET, source: 'link' });
  const ok = verifySignedToken(session, SECRET, { expectedType: 'session' });
  assert.equal(ok.ok, true);
  const later = verifySignedToken(session, SECRET, { expectedType: 'session', now: premExp + 1 });
  assert.equal(later.ok, false);
});
