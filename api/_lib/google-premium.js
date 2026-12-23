// Confirm As You Go Premium with the Google Play Developer API.
// The service-account JSON is read only from an environment variable.

import { createSign } from 'node:crypto';
import { PREMIUM_PRODUCT_ID, base64url, isProductionEnv } from './unlock-token.js';

export function googleConfig(env = process.env) {
  const raw = String(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || '').trim();
  const packageName = String(env.GOOGLE_PLAY_PACKAGE_NAME || 'com.ejrosa.asyougo').trim();
  if (!raw) return null;
  try {
    const json = JSON.parse(raw);
    if (!json.client_email || !json.private_key) return null;
    return { packageName, clientEmail: json.client_email, privateKey: json.private_key };
  } catch {
    return null;
  }
}

export function googleConfigured(env = process.env) {
  return Boolean(googleConfig(env));
}

function googleJwt(config, now = Date.now()) {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const iat = Math.floor(now / 1000);
  const payload = base64url(
    JSON.stringify({
      iss: config.clientEmail,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: 'https://oauth2.googleapis.com/token',
      iat,
      exp: iat + 3600,
    })
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const sig = signer.sign(config.privateKey);
  return `${header}.${payload}.${base64url(sig)}`;
}

async function googleAccessToken(config, fetchImpl, now) {
  const assertion = googleJwt(config, now);
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });
  const response = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    throw new Error('Google auth failed');
  }
  return data.access_token;
}

function premiumFromSubscription(data, now) {
  const state = data.subscriptionState;
  const activeStates = new Set([
    'SUBSCRIPTION_STATE_ACTIVE',
    'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
  ]);
  if (!activeStates.has(state)) {
    return { active: false, premExp: 0, error: 'Google subscription is not active' };
  }
  const items = Array.isArray(data.lineItems) ? data.lineItems : [];
  const match = items.find((item) => item.productId === PREMIUM_PRODUCT_ID) || items[0];
  if (!match || (match.productId && match.productId !== PREMIUM_PRODUCT_ID)) {
    return { active: false, premExp: 0, error: 'Purchase is not As You Go Premium' };
  }
  const expiry = match.expiryTime ? Date.parse(match.expiryTime) : 0;
  if (expiry && expiry <= now) {
    return { active: false, premExp: expiry, error: 'Premium has ended' };
  }
  return { active: true, premExp: expiry || 0 };
}

export async function verifyGooglePremium({ purchaseToken, env = process.env, fetchImpl = fetch, now = Date.now() } = {}) {
  const config = googleConfig(env);
  if (!config) {
    return {
      ok: false,
      status: 503,
      error: isProductionEnv(env)
        ? 'Google Premium verification is not configured.'
        : 'Google Premium verification is not configured.',
    };
  }
  if (!purchaseToken) {
    return { ok: false, status: 400, error: 'Missing Google purchase token' };
  }
  try {
    const access = await googleAccessToken(config, fetchImpl, now);
    const url =
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/` +
      `${encodeURIComponent(config.packageName)}/purchases/subscriptionsv2/tokens/` +
      `${encodeURIComponent(purchaseToken)}`;
    const response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${access}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { ok: false, status: 403, error: 'Google did not confirm this subscription' };
    }
    const entitlement = premiumFromSubscription(data, now);
    if (!entitlement.active) {
      return { ok: false, status: 403, error: entitlement.error };
    }
    return { ok: true, premExp: entitlement.premExp, source: 'google' };
  } catch {
    return { ok: false, status: 503, error: 'Google Premium verification failed' };
  }
}
