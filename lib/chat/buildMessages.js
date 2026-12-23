import { encode } from "gpt-tokenizer";

const SAFETY_MARGIN = 256;

// Role markers that the chat template adds around each message.
const TOKENS_PER_MESSAGE = 8;

/*
 * This is an estimate: the local models use their own tokenizers.
 * SAFETY_MARGIN absorbs small differences.
 */
function countTokens(content) {
  try {
    return encode(content).length + TOKENS_PER_MESSAGE;
  } catch {
    return Math.ceil(content.length / 4) + TOKENS_PER_MESSAGE;
  }
}

/*
 * Drop the oldest messages so that the conversation and the reply
 * fit in the model's context.
 *
 * System messages and the newest message are always kept.
 */
export function buildMessages({
  messages,
  maxContext = 8192,
  maxReply = 2048,
}) {
  const system = messages.filter(
    (message) => message.role === "system"
  );

  const history = messages.filter(
    (message) => message.role !== "system" && message.content
  );

  // A very large reply limit must not push out the whole history.
  const reservedForReply = Math.min(
    maxReply,
    Math.floor(maxContext / 2)
  );

  let available =
    maxContext - reservedForReply - SAFETY_MARGIN;

  for (const message of system) {
    available -= countTokens(message.content);
  }

  let start = history.length;

  while (start > 0) {
    const tokens = countTokens(history[start - 1].content);
    const isNewest = start === history.length;

    if (tokens > available && !isNewest) {
      break;
    }

    available -= tokens;
    start -= 1;
  }

  // Some chat templates (Gemma) reject a conversation that starts
  // with an assistant message.
  while (
    start < history.length - 1 &&
    history[start].role === "assistant"
  ) {
    start += 1;
  }

  return [...system, ...history.slice(start)];
}
