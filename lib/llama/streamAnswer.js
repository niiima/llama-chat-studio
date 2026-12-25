import { createParser } from "eventsource-parser";

const messageOf = (error) =>
  typeof error === "string"
    ? error
    : error?.message || "The model server reported an error.";

/*
 * The error for a refused request. When the prompt does not fit in the
 * context, it also has contextSize and promptTokens.
 */
async function refusal(response) {
  const text = await response.text();
  const error = new Error(
    `llama.cpp request failed (${response.status}): ${text}`
  );

  try {
    const { type, n_ctx, n_prompt_tokens } = JSON.parse(text).error;

    if (type === "exceed_context_size_error") {
      error.contextSize = n_ctx;
      error.promptTokens = n_prompt_tokens;
    }
  } catch {
    // Not JSON.
  }

  return error;
}

/*
 * Server only. Asks a model server for an answer and yields its parts:
 *
 *   { type: "reasoning" | "content", content }
 *   { type: "end", reason }   last: "stop", "length", ...
 *
 * llama.cpp separates the two with --reasoning-format deepseek.
 *
 * Throws when the server fails, also halfway: an answer without a
 * finish reason or [DONE] broke off. Aborting signal stops the model.
 */
export async function* streamAnswer(payload, signal, serverUrl) {
  const response = await fetch(`${serverUrl}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, stream: true }),
    signal,
  });

  if (!response.ok) throw await refusal(response);

  if (!response.body) throw new Error("llama.cpp response has no body");

  const decoder = new TextDecoder();
  const received = [];
  const parser = createParser({
    onEvent: ({ data }) => received.push(data),
  });

  let reason = null;

  function* read(text) {
    parser.feed(text);

    for (const data of received.splice(0)) {
      if (data === "[DONE]") {
        reason ??= "stop";
        continue;
      }

      const json = JSON.parse(data);

      if (json.error) throw new Error(messageOf(json.error));

      const { delta, finish_reason } = json.choices?.[0] || {};

      if (delta?.reasoning_content) {
        yield { type: "reasoning", content: delta.reasoning_content };
      }

      if (delta?.content) yield { type: "content", content: delta.content };

      // [DONE] follows also when the answer was cut off.
      if (finish_reason) reason = finish_reason;
    }
  }

  for await (const chunk of response.body) {
    yield* read(decoder.decode(chunk, { stream: true }));
  }

  // The last event may lack its empty line.
  yield* read(`${decoder.decode()}\n\n`);

  if (!reason) {
    throw new Error("The model server stopped before the answer was complete.");
  }

  yield { type: "end", reason };
}
