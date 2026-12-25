import assert from "node:assert/strict";
import { test } from "node:test";

import { buildMessages } from "../lib/chat/buildMessages.js";
import { countTokens } from "../lib/chat/countTokens.js";
import { streamAnswer } from "../lib/llama/streamAnswer.js";
import { streamFitted } from "../lib/llama/streamFitted.js";

const long = "word ".repeat(3000);

const file = (text) => ({ kind: "text", name: "data.json", text });

// A server with this context, that counts `factor` times our tokens.
function server(contextSize, factor = 1) {
  const requests = [];

  async function* stream({ messages }) {
    const promptTokens = Math.ceil(
      countTokens(messages.map(({ content }) => content).join("\n")) * factor
    );

    requests.push(messages);

    if (promptTokens >= contextSize) {
      throw Object.assign(new Error("refused"), { contextSize, promptTokens });
    }

    yield { type: "content", content: "ok" };
    yield { type: "end", reason: "stop" };
  }

  return { requests, stream };
}

async function ask(messages, { stream }, maxContext = 256_000) {
  const events = [];

  const messagesFor = (limit) =>
    buildMessages({ messages, maxContext: limit, maxReply: 512 });

  for await (const event of streamFitted(
    { payload: {}, messagesFor, maxContext },
    undefined,
    "",
    stream
  )) {
    events.push(event);
  }

  return events;
}

const chat = [
  { role: "user", content: "", files: [file(long)] },
  { role: "user", content: "", files: [file(long)] },
  { role: "user", content: "newest", files: [file("small")] },
];

test("a chat is trimmed to the context that the server really has", async () => {
  const small = server(2048);

  assert.equal((await ask(chat, small)).length, 2);
  assert.equal(small.requests.length, 2);
  assert.match(small.requests[1].at(-1).content, /small[\s\S]*newest/);
});

test("a chat that fits is asked once", async () => {
  const large = server(256_000);

  await ask(chat, large);
  assert.equal(large.requests.length, 1);
});

test("it is trimmed further when the server counts more tokens", async () => {
  const strict = server(2048, 2.5);

  assert.equal((await ask(chat, strict)).length, 2);
  assert.equal(strict.requests.length, 3);
});

test("a message that cannot be cut gets a plain explanation", async () => {
  await assert.rejects(
    ask([{ role: "user", content: long }], server(2048)),
    /too long for the model: about \d+ tokens, and it can read 2048 at once/
  );
});

test("other errors are passed on", async () => {
  let calls = 0;

  await assert.rejects(
    ask(chat, {
      async *stream() {
        calls += 1;
        throw new Error("down");
      },
    }),
    /down/
  );
  assert.equal(calls, 1);
});

test("the sizes are read from the error of llama.cpp", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      {
        error: {
          code: 400,
          message: "request exceeds the available context size",
          type: "exceed_context_size_error",
          n_prompt_tokens: 222102,
          n_ctx: 16128,
        },
      },
      { status: 400 }
    )
  );

  await assert.rejects(
    streamAnswer({}, undefined, "http://model").next(),
    { contextSize: 16128, promptTokens: 222102 }
  );
});
