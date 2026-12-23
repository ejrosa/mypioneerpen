// Free-letter counting. The count lives on this device or browser.
// Premium skips the cap. Editing, printing, and sharing a PDF do not count.

export const FREE_LETTER_LIMIT = 3;
export const LETTER_COUNT_KEY = 'pioneerLetterCount';
export const QUOTA_NOTE =
  "You've used your 3 free letters. PioneerPen is included with As You Go Premium.";

export const COUNTED_ACTIONS = new Set(['write', 'refresh-all', 'refresh-one']);
export const UNCOUNTED_ACTIONS = new Set(['edit', 'print', 'share-pdf', 'share-envelope']);

export function actionCountsAsLetter(action) {
  return COUNTED_ACTIONS.has(action);
}

function readStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function readLetterCount(storage) {
  const store = readStorage(storage);
  if (!store) return 0;
  try {
    const raw = Number(store.getItem(LETTER_COUNT_KEY) || '0');
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return Math.floor(raw);
  } catch {
    return 0;
  }
}

export function remainingFreeLetters(count = readLetterCount()) {
  return Math.max(0, FREE_LETTER_LIMIT - count);
}

export function isLetterCapped({ premium = false, count = readLetterCount() } = {}) {
  if (premium) return false;
  return count >= FREE_LETTER_LIMIT;
}

export function recordLetterUse(storage) {
  const store = readStorage(storage);
  const next = readLetterCount(store) + 1;
  if (!store) return next;
  try {
    store.setItem(LETTER_COUNT_KEY, String(next));
  } catch {
    // Private mode can block storage. The in-memory caller still sees the new count.
  }
  return next;
}

// Call after a counted action succeeds. Failed generation does not consume a letter.
export function consumeLetterIfNeeded({ premium = false, action, storage } = {}) {
  if (premium || !actionCountsAsLetter(action)) {
    return { counted: false, count: readLetterCount(storage), capped: isLetterCapped({ premium, count: readLetterCount(storage) }) };
  }
  const count = recordLetterUse(storage);
  return { counted: true, count, capped: isLetterCapped({ premium: false, count }) };
}
