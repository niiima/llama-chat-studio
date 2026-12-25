/*
 * The numbers on the sliders in the AI settings. They are saved with
 * each chat, and start from the defaults of its model.
 *
 * max_tokens is the context size, not the reply limit.
 */
export const defaultsOf = (engine) => ({
  max_tokens: engine?.maxTokens ?? 8192,
  max_response_tokens: engine?.max_response_tokens ?? 2048,
  temperature: engine?.temperature ?? 0.6,
  top_p: engine?.top_p ?? 0.95,
  top_k: engine?.top_k ?? 40,
  frequency_penalty: engine?.frequency_penalty ?? 0,
  presence_penalty: engine?.presence_penalty ?? 0,
});

/*
 * For a chat with this model. The saved numbers belong to the model
 * that the chat was saved with, so another one gets its own defaults.
 */
export function settingsOf(chat, engine) {
  const settings = defaultsOf(engine);

  if (!chat || chat.currentEngine !== engine?.key) return settings;

  for (const key of Object.keys(settings)) {
    const saved = chat.settings?.[key];

    if (saved != null) settings[key] = saved;
  }

  // The model may have been added again with a smaller context.
  settings.max_tokens = Math.min(
    settings.max_tokens,
    defaultsOf(engine).max_tokens
  );

  return settings;
}
