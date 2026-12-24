/*
 * Server only. Which models of a llama.cpp server can see images,
 * by model id. Without an answer from the server: {}.
 */
export async function loadVision(url = process.env.LLAMA_CPP_URL) {
  try {
    const response = await fetch(`${url}/v1/models`, {
      signal: AbortSignal.timeout(3000),
    });

    const { data } = await response.json();

    return Object.fromEntries(
      data
        .filter((model) => model.architecture?.input_modalities)
        .map(({ id, architecture }) => [
          id,
          architecture.input_modalities.includes("image"),
        ])
    );
  } catch {
    return {};
  }
}

/*
 * true, false, or null when the server does not tell. It then gets the
 * images anyway: its own error is better than a wrong guess.
 */
export function canSeeImages(vision, modelKey) {
  if (Object.hasOwn(vision, modelKey)) return vision[modelKey];

  const models = Object.values(vision);

  // A server with one model answers with it, whatever the request says.
  return models.length === 1 ? models[0] : null;
}
