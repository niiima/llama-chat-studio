async function errorOf(response) {
  const text = await response.text();

  try {
    return JSON.parse(text).error || text;
  } catch {
    return text;
  }
}

function parse(line) {
  if (!line.trim()) return null;

  try {
    return JSON.parse(line);
  } catch (error) {
    console.warn(
      "Failed to parse stream event:",
      line,
      error
    );

    return null;
  }
}

/*
 * Reads the NDJSON answer of /api/generate-chat-completion. The events
 * are listed in lib/llama/answers.js. The last one is "done".
 *
 * Throws when the request failed, or when the connection ends early.
 */
export async function* readCompletion(response) {
  if (!response.ok) {
    throw new Error(
      (await errorOf(response)) ||
        "Failed to generate response"
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  // A record can be split across HTTP chunks.
  let buffer = "";
  let ended = false;

  while (!ended) {
    const { done, value } = await reader.read();

    ended = done;
    buffer += done
      ? decoder.decode() + "\n"
      : decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");

    buffer = lines.pop();

    for (const line of lines) {
      const event = parse(line);

      if (event) yield event;
      if (event?.type === "done") return;
    }
  }

  throw new Error("The connection to the app was lost.");
}
