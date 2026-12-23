/*
 * Instructions behind the Mode and Act selectors in ChatControls.
 * The keys must match the <option> values there.
 */
const MODE_PROMPTS = {
  chat: "Keep the tone conversational. Prefer short, direct answers unless the user asks for detail.",
  coding:
    "Focus on programming. Give working code in fenced code blocks with the language named, and keep explanations brief.",
  reasoning:
    "Work through the problem carefully. Check your assumptions and explain the key steps that lead to your conclusion.",
  creative:
    "Be imaginative. Favour original ideas and vivid language over safe, generic answers.",
};

const ACT_PROMPTS = {
  coder:
    "You are a coding assistant. Help the user write, understand and debug code.",
  developer:
    "You are a senior software developer. Weigh design trade-offs, point out risks and edge cases, and recommend maintainable solutions.",
  assistant:
    "You are a helpful general assistant. Answer clearly and accurately on any topic.",
  creative:
    "You are a creative assistant. Help the user with writing, brainstorming and developing ideas.",
};

/*
 * The user's own system prompt goes last so that it can refine
 * or override the presets.
 */
export function buildSystemPrompt({ mode, act, systemPrompt }) {
  return [ACT_PROMPTS[act], MODE_PROMPTS[mode], systemPrompt?.trim()]
    .filter(Boolean)
    .join("\n\n");
}
