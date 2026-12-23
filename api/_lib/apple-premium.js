// Confirm As You Go Premium with Apple's App Store Server API.
// Credentials come only from environment variables.

import { createPrivateKey, sign } from 'node:crypto';
import { PREMIUM_PRODUCT_ID, base64url, isProductionEnv } from './unlock-token.js';

const PRODUCTION_HOST = 'https://api.storekit.itunes.apple.com';
const SANDBOX_HOST = 'https://api.storekit-sandbox.apple.com';

export function appleConfig(env = process.env) {
  const issuerId = String(env.APPLE_ISSUER_ID || '').trim();
  const keyId = String(env.APPLE_KEY_ID || '').trim();
  const privateKey = String(env.APPLE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const bundleId = String(env.APPLE_BUNDLE_ID || 'com.ejrosa.asyougo').trim();
  if (!issuerId || !keyId || !privateKey) return null;
  return { issuerId, keyId, privateKey, bundleId };
}

export function appleConfigured(env = process.env) {
  return Boolean(appleConfig(env));
}

function derToJose(sig) {
  // ECDSA P-256 DER to raw R||S for JWT ES256.
  let offset = 2;
  if (sig[1] & 0x80) offset += sig[1] & 0x7f;
  if (sig[offset] !== 0x02) throw new Error('Invalid Apple key signature');
  const rLen = sig[offset + 1];
  let r = sig.subarray(offset + 2, offset + 2 + rLen);
  offset = offset + 2 + rLen;
  if (sig[offset] !== 0x02) throw new Error('Invalid Apple key signature');
  const sLen = sig[offset + 1];
  let s = sig.subarray(offset + 2, offset + 2 + sLen);
  if (r.length > 32) r = r.subarray(r.length - 32);
  if (s.length > 32) s = s.subarray(s.length - 32);
  const out = Buffer.alloc(64);
  r.copy(out, 32 - r.length);
  s.copy(out, 64 - s.length);
  return out;
}

export function makeAppleJwt(config, now = Date.now()) {
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: config.keyId, typ: 'JWT' }));
  const iat = Math.floor(now / 1000);
  const payload = base64url(
    JSON.stringify({
      iss: config.issuerId,
      iat,
      exp: iat + 1200,
      aud: 'appstoreconnect-v1',
      bid: config.bundleId,
    })
  );
  const key = createPrivateKey(config.privateKey);
  const der = sign('sha256', Buffer.from(`${header}.${payload}`), { key, dsaEncoding: 'der' });
  return `${header}.${payload}.${base64url(derToJose(der))}`;
}

export function decodeJwsPayload(jws) {
  const parts = String(jws || '').split('.');
  if (parts.length < 2) return null;
  try {
    const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

async function appleGet(path, jwt, host, fetchImpl) {
  const response = await fetchImpl(`${host}${path}`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  const text = await response.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  return { ok: response.ok, status: response.status, body };
}

function entitlementFromTransaction(tx, now) {
  if (!tx) return { active: false, premExp: 0, error: 'Apple returned no transaction' };
  if (tx.bundleId && tx.bundleId !== 'com.ejrosa.asyougo') {
    return { active: false, premExp: 0, error: 'Transaction is not for As You Go' };
  }
  if (tx.productId !== PREMIUM_PRODUCT_ID) {
    return { active: false, premExp: 0, error: 'Transaction is not As You Go Premium' };
  }
  if (tx.revocationDate) {
    return { active: false, premExp: 0, error: 'Premium was refunded or revoked' };
  }
  const expires = Number(tx.expiresDate || 0);
  if (expires && expires <= now) {
    return { active: false, premExp: expires, error: 'Premium has ended' };
  }
  return { active: true, premExp: expires || 0 };
}

export async function verifyApplePremium({ signedTransaction, transactionId, env = process.env, fetchImpl = fetch, now = Date.now() } = {}) {
  const config = appleConfig(env);
  if (!config) {
    if (isProductionEnv(env)) {
      return { ok: false, status: 503, error: 'Apple Premium verification is not configured.' };
    }
    return { ok: false, status: 503, error: 'Apple Premium verification is not configured.' };
  }

  let txId = transactionId;
  if (!txId && signedTransaction) {
    const decoded = decodeJwsPayload(signedTransaction);
    txId = decoded?.transactionId || decoded?.originalTransactionId;
  }
  if (!txId) {
    return { ok: false, status: 400, error: 'Missing Apple transaction' };
  }

  const jwt = makeAppleJwt(config, now);
  const hosts = String(env.APPLE_APP_STORE_ENV || '').toLowerCase() === 'sandbox'
    ? [SANDBOX_HOST, PRODUCTION_HOST]
    : [PRODUCTION_HOST, SANDBOX_HOST];

  let lastError = 'Apple did not confirm this subscription';
  for (const host of hosts) {
    const result = await appleGet(`/inApps/v1/transactions/${encodeURIComponent(txId)}`, jwt, host, fetchImpl);
    if (result.status === 404) {
      lastError = 'Apple transaction was not found';
      continue;
    }
    if (!result.ok) {
      lastError = 'Apple Premium verification failed';
      continue;
    }
    const signed = result.body.signedTransactionInfo;
    const tx = decodeJwsPayload(signed);
    const entitlement = entitlementFromTransaction(tx, now);
    if (!entitlement.active) {
      return { ok: false, status: 403, error: entitlement.error };
    }
    return { ok: true, premExp: entitlement.premExp, source: 'apple' };
  }
  return { ok: false, status: 403, error: lastError };
}
