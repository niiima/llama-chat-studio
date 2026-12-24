/*
 * A llama.cpp server, or another one with the same /v1 API, that the
 * person points the app to.
 */

export const DEFAULT_CONTEXT = 8192;
export const MAX_NAME_LENGTH = 80;
const MAX_KEY_LENGTH = 200;

/*
 * Whether this is a model's name or file, typed where an address
 * belongs. A host name has no "_", and no quantization such as "Q4".
 */
export function isModelName(text) {
  const value = String(text ?? "").trim();

  if (/\.gguf$/i.test(value)) return true;

  return !/[:./]/.test(value) && /_|-q\d/i.test(value);
}

export const MODEL_NAME_PROBLEM =
  "This looks like a model's name. Here the app needs the address of the server that runs it, such as localhost:8080.";

/*
 * "8080", "localhost:8080" or "http://host:8080/v1" as
 * "http://host:8080". null when it is no web address.
 */
export function serverUrl(address) {
  let text = String(address ?? "").trim();

  if (!text || isModelName(text)) return null;

  if (/^\d+$/.test(text)) text = `127.0.0.1:${text}`;
  if (!/^[a-z][a-z\d+.-]*:\/\//i.test(text)) text = `http://${text}`;

  try {
    const url = new URL(text);

    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    const path = url.pathname.replace(/\/+$/, "").replace(/\/v1$/, "");

    return `${url.origin}${path}`;
  } catch {
    return null;
  }
}

// The models that answer in text, from the reply of /v1/models.
export function readServerModels(reply) {
  if (!Array.isArray(reply?.data)) return [];

  return reply.data
    .filter(
      (model) =>
        typeof model?.id === "string" &&
        model.id &&
        !model.helper &&
        (model.architecture?.output_modalities?.includes("text") ?? true)
    )
    .map((model) => ({
      key: model.id,
      // llama.cpp without --alias uses the path of the file as the id.
      name: String(model.label || model.id)
        .split(/[\\/]/)
        .pop()
        .replace(/\.gguf$/i, "")
        .slice(0, MAX_NAME_LENGTH),
      // llama.cpp tells the context size. Other servers may not.
      maxTokens: model.meta?.n_ctx || null,
    }));
}

// Server only. Throws with a message for the person.
export async function fetchModels(url) {
  let reply;

  try {
    const response = await fetch(`${url}/v1/models`, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) throw new Error(`status ${response.status}`);

    reply = await response.json();
  } catch (cause) {
    throw new Error(
      `No model server answered at ${url}. Check that it is running, or add the model by hand.`,
      { cause }
    );
  }

  return readServerModels(reply);
}

// A model to add, from a request: { fields } or { problem }.
export function readModel(body) {
  const name = String(body?.name ?? "").trim();
  const key = String(body?.key ?? "").trim();
  const address = String(body?.address ?? "").trim();
  const url = address ? serverUrl(address) : "";
  const maxTokens = Number(body?.maxTokens || DEFAULT_CONTEXT);

  if (!key || key.length > MAX_KEY_LENGTH) {
    return { problem: "A model needs the id that the server knows it by." };
  }

  if (name.length > MAX_NAME_LENGTH) {
    return { problem: "This name is too long." };
  }

  if (url === null) {
    return {
      problem: isModelName(address)
        ? MODEL_NAME_PROBLEM
        : "This is not a server address.",
    };
  }

  if (!Number.isInteger(maxTokens) || maxTokens < 512) {
    return { problem: "The context size is a number of at least 512." };
  }

  return { fields: { name: name || key, key, url, maxTokens } };
}

// An added model, in the same shape as those in model/model.js.
export function toEngine({ _id, name, key, url, maxTokens }) {
  return {
    id: String(_id),
    name,
    key,
    url,
    maxTokens,
    max_response_tokens: Math.min(2048, Math.floor(maxTokens / 2)),
    temperature: 0.7,
    top_p: 0.95,
    top_k: 40,
    isAdded: true,
  };
}
