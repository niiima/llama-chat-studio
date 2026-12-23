import assert from "node:assert/strict";
import { test } from "node:test";

import { buildMessages } from "../lib/chat/buildMessages.js";
import { buildSystemPrompt } from "../lib/chat/buildSystemPrompt.js";
import { contextOf, roomForMessages } from "../lib/chat/contextSize.js";
import { countTokens } from "../lib/chat/countTokens.js";

const user = (content, files) => ({ role: "user", content, files });
const assistant = (content) => ({ role: "assistant", content });
const system = (content) => ({ role: "system", content });

const image = {
  kind: "image",
  name: "cat.png",
  data: "data:image/png;base64,AAAA",
  tokens: 300,
};

const textFile = (text) => ({ kind: "text", name: "notes.txt", text });

const long = "word ".repeat(3000);

test("a short conversation is sent as it is", () => {
  const messages = [system("Be brief."), user("Hi"), assistant("Hello"), user("Bye")];

  assert.deepEqual(
    buildMessages({ messages }),
    messages.map(({ role, content }) => ({ role, content }))
  );
});

test("the oldest messages are dropped, system and newest are kept", () => {
  const result = buildMessages({
    messages: [
      system("Be brief."),
      user(`first ${long}`),
      assistant("old answer"),
      user("newest"),
    ],
    maxContext: 4096,
    maxReply: 1024,
  });

  // The old answer is gone too: no chat may start with the assistant.
  assert.deepEqual(result, [system("Be brief."), { role: "user", content: "newest" }]);
});

test("the newest message is kept even when it is too long", () => {
  const result = buildMessages({
    messages: [user("old"), assistant("old"), user(long)],
    maxContext: 2048,
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].content, long);
});

test("messages without text or files are left out", () => {
  const result = buildMessages({
    messages: [user("Hi"), assistant(""), user("Still there?")],
  });

  assert.deepEqual(
    result.map(({ content }) => content),
    ["Hi", "Still there?"]
  );
});

test("a model that sees images gets the image", () => {
  const [message] = buildMessages({ messages: [user("What is it?", [image])] });

  assert.deepEqual(message.content, [
    { type: "image_url", image_url: { url: image.data } },
    { type: "text", text: "What is it?" },
  ]);
});

test("a model that sees no images is told about the image", () => {
  const [message] = buildMessages({
    messages: [user("What is it?", [image])],
    seesImages: false,
  });

  assert.equal(
    message.content,
    '[Image "cat.png", which you cannot see.]\n\nWhat is it?'
  );
});

test("a text file comes before the question", () => {
  const [message] = buildMessages({
    messages: [user("Sum it up", [textFile("some notes")])],
  });

  assert.equal(
    message.content,
    '<file name="notes.txt">\nsome notes\n</file>\n\nSum it up'
  );
});

test("the beginning of a file that is too long is kept, and fits", () => {
  const limits = { maxContext: 4096, maxReply: 1024 };

  const [message] = buildMessages({
    messages: [user("Sum it up", [textFile(`START ${long}${long}`)])],
    ...limits,
  });

  assert.match(message.content, /START word/);
  assert.match(message.content, /The rest of this file is left out/);
  assert.match(message.content, /Sum it up$/);
  assert.ok(countTokens(message.content) <= roomForMessages(limits));
});

test("a very large reply limit leaves half of the context", () => {
  assert.equal(roomForMessages({ maxContext: 8192, maxReply: 100_000 }), 3840);
});

test("the settings of a chat win over those of the model", () => {
  const engine = { maxTokens: 4096, max_response_tokens: 512 };

  assert.deepEqual(contextOf({ engine, AIstate: {} }), {
    maxContext: 4096,
    maxReply: 512,
  });

  assert.deepEqual(
    contextOf({ engine, AIstate: { max_response_tokens: 100 } }),
    { maxContext: 4096, maxReply: 100 }
  );
});

test("the system prompt goes from general to specific", () => {
  const prompt = buildSystemPrompt({
    act: "coder",
    mode: "chat",
    projectInstructions: " PROJECT ",
    systemPrompt: " CHAT ",
  });

  const parts = prompt.split("\n\n");

  assert.equal(parts.length, 4);
  assert.match(parts[0], /coding assistant/);
  assert.match(parts[1], /conversational/);
  assert.deepEqual(parts.slice(2), ["PROJECT", "CHAT"]);
});

test("without any instructions there is no system prompt", () => {
  assert.equal(buildSystemPrompt({ mode: "", act: "", systemPrompt: " " }), "");
});
