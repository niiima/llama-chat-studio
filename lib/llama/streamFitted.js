import { streamAnswer } from "./streamAnswer.js";

const MAX_TRIES = 3;

const tooLong = ({ promptTokens, contextSize }) =>
  new Error(
    `This is too long for the model: about ${promptTokens} tokens, and it can read ${contextSize} at once. Shorten the message or the instructions, or start the model server with a larger context.`
  );

/*
 * Server only. Like streamAnswer, for a server whose context is smaller
 * than the app was told. The server says so before it answers, and the
 * messages are then built again for the size that it names.
 *
 * messagesFor(maxContext): the messages that fit, see buildMessages.
 */
export async function* streamFitted(
  { payload, messagesFor, maxContext = 8192 },
  signal,
  serverUrl,
  stream = streamAnswer
) {
  let limit = maxContext;
  let messages = messagesFor(limit);

  for (let attempt = 1; ; attempt += 1) {
    try {
      yield* stream({ ...payload, messages }, signal, serverUrl);
      return;
    } catch (error) {
      const { contextSize, promptTokens } = error;

      if (!contextSize || !promptTokens) throw error;

      // Within the right size already: our token counts were too low.
      limit =
        limit > contextSize
          ? contextSize
          : Math.floor(((limit * contextSize) / promptTokens) * 0.9);

      const shorter = messagesFor(limit);

      // Nothing is left to leave out.
      if (
        attempt === MAX_TRIES ||
        JSON.stringify(shorter) === JSON.stringify(messages)
      ) {
        throw tooLong(error);
      }

      messages = shorter;
    }
  }
}
