import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FREE_LETTER_LIMIT,
  QUOTA_NOTE,
  actionCountsAsLetter,
  consumeLetterIfNeeded,
  isLetterCapped,
  readLetterCount,
  remainingFreeLetters,
} from './letter-quota.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
}

test('write and both refresh actions count as one letter', () => {
  assert.equal(actionCountsAsLetter('write'), true);
  assert.equal(actionCountsAsLetter('refresh-all'), true);
  assert.equal(actionCountsAsLetter('refresh-one'), true);
});

test('editing, printing, and sharing a PDF do not count', () => {
  assert.equal(actionCountsAsLetter('edit'), false);
  assert.equal(actionCountsAsLetter('print'), false);
  assert.equal(actionCountsAsLetter('share-pdf'), false);
  assert.equal(actionCountsAsLetter('share-envelope'), false);
});

test('three successful counted actions reach the cap', () => {
  const storage = memoryStorage();
  consumeLetterIfNeeded({ action: 'write', storage });
  consumeLetterIfNeeded({ action: 'refresh-all', storage });
  const third = consumeLetterIfNeeded({ action: 'refresh-one', storage });
  assert.equal(third.count, FREE_LETTER_LIMIT);
  assert.equal(third.capped, true);
  assert.equal(isLetterCapped({ count: readLetterCount(storage) }), true);
  assert.equal(remainingFreeLetters(readLetterCount(storage)), 0);
});

test('Premium never hits the cap and does not increment the count', () => {
  const storage = memoryStorage({ pioneerLetterCount: '3' });
  const result = consumeLetterIfNeeded({ premium: true, action: 'write', storage });
  assert.equal(result.counted, false);
  assert.equal(readLetterCount(storage), 3);
  assert.equal(isLetterCapped({ premium: true, count: 3 }), false);
});

test('the cap note has no price', () => {
  assert.equal(
    QUOTA_NOTE,
    "You've used your 3 free letters. PioneerPen is included with As You Go Premium."
  );
  assert.equal(/\$|price|buy|purchase/i.test(QUOTA_NOTE), false);
});
