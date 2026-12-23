// Premium recognition for the website and the native shells.
// iOS reads the shared App Group. Android reads a signature-checked provider
// that As You Go still has to publish. The website uses a server-issued session.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { apiUrl, isNativeApp } from './platform.js';

const PremiumStatus = registerPlugin('PremiumStatus');

export const PREMIUM_SESSION_KEY = 'pioneerPremiumSession';
export const PREMIUM_EXPIRES_KEY = 'pioneerPremiumExpiresAt';
export const BROWSER_ID_KEY = 'pioneerBrowserId';

function storage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function readPremiumSession() {
  const store = storage();
  if (!store) return { session: '', premExp: 0 };
  try {
    return {
      session: store.getItem(PREMIUM_SESSION_KEY) || '',
      premExp: Number(store.getItem(PREMIUM_EXPIRES_KEY) || '0') || 0,
    };
  } catch {
    return { session: '', premExp: 0 };
  }
}

export function savePremiumSession(session, premExp) {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(PREMIUM_SESSION_KEY, session);
    store.setItem(PREMIUM_EXPIRES_KEY, String(premExp || 0));
  } catch {
    // Ignore blocked storage.
  }
}

export function clearPremiumSession() {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(PREMIUM_SESSION_KEY);
    store.removeItem(PREMIUM_EXPIRES_KEY);
  } catch {
    // Ignore.
  }
}

export function browserId() {
  const store = storage();
  if (!store) return 'unknown-browser';
  try {
    let id = store.getItem(BROWSER_ID_KEY);
    if (!id) {
      id = (globalThis.crypto?.randomUUID && globalThis.crypto.randomUUID()) || `b-${Date.now()}-${Math.random()}`;
      store.setItem(BROWSER_ID_KEY, id);
    }
    return id;
  } catch {
    return 'unknown-browser';
  }
}

function sessionStillOpen(premExp) {
  if (!premExp) return true;
  return premExp > Date.now();
}

async function nativePremium() {
  if (!isNativeApp()) return { known: false, premium: false };
  try {
    const result = await PremiumStatus.status();
    return {
      known: Boolean(result?.known),
      premium: Boolean(result?.premium),
      expiresAt: Number(result?.expiresAt || 0) || 0,
      source: result?.source || Capacitor.getPlatform(),
    };
  } catch {
    return { known: false, premium: false };
  }
}

async function websitePremium() {
  const saved = readPremiumSession();
  if (!saved.session) return { premium: false };
  if (!sessionStillOpen(saved.premExp)) {
    clearPremiumSession();
    return { premium: false };
  }
  try {
    const response = await fetch(apiUrl('/api/premium-status'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session: saved.session }),
    });
    const data = await response.json().catch(() => ({}));
    if (data.premium) {
      savePremiumSession(saved.session, data.premExp || saved.premExp);
      return { premium: true, premExp: data.premExp || saved.premExp, source: 'website' };
    }
    clearPremiumSession();
    return { premium: false };
  } catch {
    // Offline: keep a still-unexpired saved session so a Premium visit is not
    // capped just because the status check could not run.
    return { premium: true, premExp: saved.premExp, source: 'website-offline' };
  }
}

export async function resolvePremium() {
  const native = await nativePremium();
  if (native.premium) return { premium: true, ...native };
  const web = await websitePremium();
  if (web.premium) return web;
  return { premium: false, nativeKnown: native.known, source: native.source || 'none' };
}

export async function redeemUnlockToken(token) {
  const response = await fetch(apiUrl('/api/premium-redeem'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.premium || !data.session) {
    throw new Error(data.error || 'Could not use this unlock link.');
  }
  savePremiumSession(data.session, data.premExp || 0);
  return data;
}

export async function redeemBackupCode(code) {
  const response = await fetch(apiUrl('/api/premium-redeem'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, browserId: browserId() }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.premium || !data.session) {
    throw new Error(data.error || 'Could not use this backup code.');
  }
  savePremiumSession(data.session, data.premExp || 0);
  return data;
}

export function unlockTokenFromLocation(search = globalThis.location?.search || '') {
  const params = new URLSearchParams(search);
  return params.get('unlock') || '';
}

export function stripUnlockFromUrl() {
  try {
    const url = new URL(globalThis.location.href);
    if (!url.searchParams.has('unlock')) return;
    url.searchParams.delete('unlock');
    globalThis.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore.
  }
}
