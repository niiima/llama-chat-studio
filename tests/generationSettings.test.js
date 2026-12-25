import assert from "node:assert/strict";
import { test } from "node:test";

import { settingsOf } from "../lib/chat/generationSettings.js";

const small = { key: "small", maxTokens: 4096, temperature: 0.6, top_k: 20 };
const big = { key: "big", maxTokens: 32768, temperature: 1, top_k: 64 };

const chat = {
  currentEngine: "big",
  settings: { temperature: 1.77, top_k: 0, max_tokens: null },
};

test("a chat keeps its saved numbers, also zero", () => {
  const settings = settingsOf(chat, big);

  assert.equal(settings.temperature, 1.77);
  assert.equal(settings.top_k, 0);
});

test("older chats without a context size get that of the model", () => {
  assert.equal(settingsOf(chat, big).max_tokens, 32768);
});

test("another model starts from its own defaults", () => {
  const settings = settingsOf(chat, small);

  assert.equal(settings.max_tokens, 4096);
  assert.equal(settings.temperature, 0.6);
  assert.equal(settings.top_k, 20);
});

test("a saved context size is no larger than the model allows", () => {
  const saved = { currentEngine: "small", settings: { max_tokens: 16000 } };

  assert.equal(settingsOf(saved, small).max_tokens, 4096);
});
