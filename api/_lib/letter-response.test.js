import assert from 'node:assert/strict';
import test from 'node:test';
import {
  letterTextFromMessage,
  splitLetterVariants,
  summarizeClaudeMessage,
} from './letter-response.js';

// Shape documented for Claude Sonnet 5.5 when adaptive thinking spends the
// whole max_tokens budget before any text block is emitted. The thinking
// field is empty because display defaults to "omitted". This is what
// production turned into {"variants":[""]} with HTTP 200.
const thinkingOnlyMaxTokens = {
  stop_reason: 'max_tokens',
  content: [
    { type: 'thinking', thinking: '', signature: 'do-not-log-this' },
  ],
  usage: {
    output_tokens: 1000,
    output_tokens_details: { thinking_tokens: 1000 },
  },
};

function legacyVariants(data) {
  const text = (data.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n');
  const variants = text
    .split(/\n-{3,}\n/)
    .map((variant) => variant.trim())
    .filter(Boolean);
  return variants.length ? variants : [text];
}

test('the old parser turns a thinking-only max_tokens response into [""]', () => {
  assert.deepEqual(legacyVariants(thinkingOnlyMaxTokens), ['']);
});

test('a thinking-only response has no letter text and is safe to log', () => {
  assert.equal(letterTextFromMessage(thinkingOnlyMaxTokens), '');
  assert.deepEqual(splitLetterVariants(''), []);
  const summary = summarizeClaudeMessage(thinkingOnlyMaxTokens);
  assert.deepEqual(summary, {
    stop_reason: 'max_tokens',
    block_types: ['thinking'],
    output_tokens: 1000,
    thinking_tokens: 1000,
  });
  assert.equal(JSON.stringify(summary).includes('do-not-log-this'), false);
});

test('text after an empty thinking block is still the letter', () => {
  const message = {
    stop_reason: 'end_turn',
    content: [
      { type: 'thinking', thinking: '', signature: 'sig' },
      { type: 'text', text: 'Warm\nHello Rosa.\n\n---\n\nBrief\nHi Rosa.\n\n---\n\nThoughtful\nDear Rosa.' },
    ],
    usage: { output_tokens: 80, output_tokens_details: { thinking_tokens: 0 } },
  };
  assert.deepEqual(splitLetterVariants(letterTextFromMessage(message)), [
    'Warm\nHello Rosa.',
    'Brief\nHi Rosa.',
    'Thoughtful\nDear Rosa.',
  ]);
});

test('whitespace-only text is not a draft', () => {
  const message = {
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: '   \n' }],
  };
  assert.deepEqual(splitLetterVariants(letterTextFromMessage(message)), []);
});
