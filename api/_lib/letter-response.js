// Turn a Claude Messages response into the three letter drafts.
//
// Claude Sonnet 5.5 thinks before it writes unless the request sets
// thinking.type to "between_tools". Thinking tokens count toward
// max_tokens, and the thinking text is omitted by default, so a block
// looks like { type: "thinking", thinking: "", signature: "..." }.
// With max_tokens: 1000 the model can spend the whole budget on that
// thinking pass and stop with stop_reason "max_tokens" before any text
// block exists. Reading only type "text" then yields an empty string.

export function letterTextFromMessage(data) {
  const blocks = Array.isArray(data?.content) ? data.content : [];
  return blocks
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

export function splitLetterVariants(text) {
  if (!text) return [];
  return text
    .split(/\n-{3,}\n/)
    .map((variant) => variant.trim())
    .filter(Boolean);
}

// Safe to log. Omits letter text, the system prompt, and thinking signatures.
export function summarizeClaudeMessage(data) {
  const blocks = Array.isArray(data?.content) ? data.content : [];
  return {
    stop_reason: data?.stop_reason ?? null,
    block_types: blocks.map((block) => (block && block.type) || 'unknown'),
    output_tokens: data?.usage?.output_tokens ?? null,
    thinking_tokens: data?.usage?.output_tokens_details?.thinking_tokens ?? null,
  };
}
