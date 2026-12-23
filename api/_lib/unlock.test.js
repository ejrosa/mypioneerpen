import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BACKUP_BROWSER_LIMIT,
  makeLinkToken,
  makeSessionToken,
  requireIssueSecret,
  requireUnlockSecret,
  signPayload,
  trialReportIsPlausible,
  unlockLinkUrl,
  verifySignedToken,
} from './unlock-token.js';
import { handleIssue, handleRedeem, handleStatus } from './premium-handlers.js';
import { resetMemoryStore } from './unlock-store.js';
import { verifyApplePremium } from './apple-premium.js';
import { verifyGooglePremium } from './google-premium.js';

const SECRET = 'test-unlock-secret';
const ISSUE = 'test-issue-secret';

function env(extra = {}) {
  return {
    PIONEERPEN_UNLOCK_SECRET: SECRET,
    PIONEERPEN_ISSUE_SECRET: ISSUE,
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

test('production fails closed when unlock secrets are missing', () => {
  const missingUnlock = requireUnlockSecret({ VERCEL_ENV: 'production' });
  const missingIssue = requireIssueSecret({ VERCEL_ENV: 'production' });
  assert.equal(missingUnlock.ok, false);
  assert.equal(missingIssue.ok, false);
});

test('the As You Go trial report is accepted only inside a 90-day window', () => {
  const now = Date.now();
  const good = trialReportIsPlausible({ startedAt: now - 86400000, expiresAt: now + 80 * 86400000 }, now);
  assert.equal(good.ok, true);
  const ended = trialReportIsPlausible({ startedAt: now - 100 * 86400000, expiresAt: now - 1000 }, now);
  assert.equal(ended.ok, false);
  const tooLong = trialReportIsPlausible({ startedAt: now, expiresAt: now + 200 * 86400000 }, now);
  assert.equal(tooLong.ok, false);
});

test('issue, redeem, and single-use link pass', async () => {
  resetMemoryStore();
  const issueRes = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${ISSUE}` },
      body: {
        kind: 'link',
        trial: { startedAt: Date.now() - 1000, expiresAt: Date.now() + 10 * 86400000 },
      },
    },
    issueRes,
    env()
  );
  assert.equal(issueRes.statusCode, 200);
  assert.match(issueRes.body.url, /^https:\/\/mypioneerpen\.vercel\.app\/\?unlock=/);
  assert.equal(unlockLinkUrl(issueRes.body.token), issueRes.body.url);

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

test('a backup code unlocks at most three browsers', async () => {
  resetMemoryStore();
  const issueRes = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${ISSUE}` },
      body: {
        kind: 'backup',
        trial: { startedAt: Date.now() - 1000, expiresAt: Date.now() + 10 * 86400000 },
      },
    },
    issueRes,
    env()
  );
  assert.equal(issueRes.statusCode, 200);
  assert.match(issueRes.body.code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(issueRes.body.maxBrowsers, BACKUP_BROWSER_LIMIT);

  for (const id of ['browser-a', 'browser-b', 'browser-c']) {
    const res = mockRes();
    await handleRedeem(
      { method: 'POST', headers: {}, body: { code: issueRes.body.code, browserId: id } },
      res,
      env()
    );
    assert.equal(res.statusCode, 200, id);
  }

  const fourth = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { code: issueRes.body.code, browserId: 'browser-d' } },
    fourth,
    env()
  );
  assert.equal(fourth.statusCode, 403);

  const again = mockRes();
  await handleRedeem(
    { method: 'POST', headers: {}, body: { code: issueRes.body.code, browserId: 'browser-a' } },
    again,
    env()
  );
  assert.equal(again.statusCode, 200);
});

test('production backup codes fail closed without durable storage', async () => {
  const res = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: { authorization: `Bearer ${ISSUE}` },
      body: {
        kind: 'backup',
        trial: { startedAt: Date.now() - 1000, expiresAt: Date.now() + 86400000 },
      },
    },
    res,
    env({ VERCEL_ENV: 'production' })
  );
  assert.equal(res.statusCode, 503);
});

test('issue rejects a missing secret', async () => {
  const res = mockRes();
  await handleIssue(
    {
      method: 'POST',
      headers: {},
      body: { kind: 'link', trial: { startedAt: Date.now(), expiresAt: Date.now() + 86400000 } },
    },
    res,
    env()
  );
  assert.equal(res.statusCode, 401);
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
