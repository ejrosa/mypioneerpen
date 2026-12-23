// Durable unlock state: used link-pass ids, and backup-code redemptions.
// Link passes are also short-lived, so a missing store still leaves a small window.
// Backup codes must remember how many browsers already unlocked, so production
// refuses to issue or redeem a backup code when no durable store is configured.
//
// Optional Redis REST (Vercel KV / Upstash). Nothing is provisioned here.
//   KV_REST_API_URL + KV_REST_API_TOKEN
//   or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN

import { isProductionEnv } from './unlock-token.js';

const memory = {
  usedJti: new Map(),
  backup: new Map(),
  rate: new Map(),
};

export const ISSUE_RATE_LIMIT = 8;
export const ISSUE_RATE_WINDOW_SECONDS = 10 * 60;

function redisConfig(env = process.env) {
  const url = String(env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || '').trim();
  const token = String(env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ''), token };
}

export function hasDurableStore(env = process.env) {
  return Boolean(redisConfig(env));
}

export function backupStoreRequired(env = process.env) {
  return isProductionEnv(env) && !hasDurableStore(env);
}

async function redis(command, env = process.env) {
  const cfg = redisConfig(env);
  if (!cfg) return null;
  const response = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  if (!response.ok) {
    throw new Error(`Unlock store returned ${response.status}`);
  }
  const data = await response.json();
  return data.result;
}

function pruneMemory(now = Date.now()) {
  for (const [jti, exp] of memory.usedJti) {
    if (exp <= now) memory.usedJti.delete(jti);
  }
}

export async function consumeLinkJti(jti, ttlSeconds, env = process.env) {
  if (!jti) return { ok: false, reused: false };
  const ttl = Math.max(1, Number(ttlSeconds) || 1);
  if (redisConfig(env)) {
    const result = await redis(['SET', `pp:jti:${jti}`, '1', 'EX', String(ttl), 'NX'], env);
    if (result === 'OK') return { ok: true, reused: false };
    return { ok: false, reused: true };
  }
  pruneMemory();
  if (memory.usedJti.has(jti)) return { ok: false, reused: true };
  memory.usedJti.set(jti, Date.now() + ttl * 1000);
  return { ok: true, reused: false };
}

export async function saveBackupCode(hash, record, env = process.env) {
  const payload = JSON.stringify(record);
  const ttl = backupTtlSeconds(record.premExp);
  if (redisConfig(env)) {
    await redis(['SET', `pp:code:${hash}`, payload, 'EX', String(ttl)], env);
    return;
  }
  memory.backup.set(hash, { ...record, browsers: [...(record.browsers || [])] });
}

export async function readBackupCode(hash, env = process.env) {
  if (redisConfig(env)) {
    const raw = await redis(['GET', `pp:code:${hash}`], env);
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  }
  const record = memory.backup.get(hash);
  return record ? { ...record, browsers: [...(record.browsers || [])] } : null;
}

export async function redeemBackupBrowser(hash, browserId, limit, env = process.env) {
  const record = await readBackupCode(hash, env);
  if (!record) return { ok: false, error: 'Unknown backup code' };
  const browsers = Array.isArray(record.browsers) ? record.browsers : [];
  if (browsers.includes(browserId)) {
    return { ok: true, record, already: true };
  }
  if (browsers.length >= limit) {
    return { ok: false, error: 'This backup code has already unlocked the maximum number of browsers.' };
  }
  const next = { ...record, browsers: [...browsers, browserId] };
  await saveBackupCode(hash, next, env);
  return { ok: true, record: next, already: false };
}

function backupTtlSeconds(premExp) {
  const end = Number(premExp);
  if (!Number.isFinite(end) || end <= 0) return 400 * 24 * 60 * 60;
  return Math.max(60, Math.ceil((end - Date.now()) / 1000) + 24 * 60 * 60);
}

export async function hitIssueRateLimit(key, env = process.env) {
  const id = String(key || 'unknown').slice(0, 200);
  if (redisConfig(env)) {
    const count = Number(await redis(['INCR', `pp:issue:${id}`], env) || 0);
    if (count === 1) {
      await redis(['EXPIRE', `pp:issue:${id}`, String(ISSUE_RATE_WINDOW_SECONDS)], env);
    }
    return { limited: count > ISSUE_RATE_LIMIT, count };
  }
  const now = Date.now();
  const current = memory.rate.get(id);
  if (!current || current.resetAt <= now) {
    memory.rate.set(id, { count: 1, resetAt: now + ISSUE_RATE_WINDOW_SECONDS * 1000 });
    return { limited: false, count: 1 };
  }
  current.count += 1;
  return { limited: current.count > ISSUE_RATE_LIMIT, count: current.count };
}

export function resetMemoryStore() {
  memory.usedJti.clear();
  memory.backup.clear();
  memory.rate.clear();
}
