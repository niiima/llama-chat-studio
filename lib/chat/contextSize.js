// Absorbs small differences between our token counts and the model's.
const SAFETY_MARGIN = 256;

// The size of the context and the reply limit, for what usePane returns.
export const contextOf = ({ engine, AIstate }) => ({
  maxContext: AIstate.max_tokens ?? engine.maxTokens ?? 8192,
  maxReply:
    AIstate.max_response_tokens ?? engine.max_response_tokens ?? 2048,
});

// The tokens left for everything that is sent to the model.
export function roomForMessages({ maxContext = 8192, maxReply = 2048 }) {
  // A very large reply limit must not push out the whole history.
  const reservedForReply = Math.min(maxReply, Math.floor(maxContext / 2));

  return maxContext - reservedForReply - SAFETY_MARGIN;
}
