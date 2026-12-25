import assert from "node:assert/strict";
import { test } from "node:test";

import { readCompletion } from "../lib/chat/readCompletion.js";

const streamOf = (...chunks) =>
  new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(chunk);
        controller.close();
      },
    })
  );

const bytes = (text) => new TextEncoder().encode(text);

async function read(response) {
  const events = [];
  for await (const event of readCompletion(response)) events.push(event);
  return events;
}

const line = (event) => `${JSON.stringify(event)}\n`;

const done = { type: "done", notice: null };

test("lines and letters can be split across chunks", async () => {
  const answer = [
    { type: "reasoning", content: "hmm" },
    { type: "content", content: "سلام 👋" },
    done,
  ];

  const all = bytes(answer.map(line).join(""));
  const single = Array.from(all, (byte) => Uint8Array.of(byte));

  assert.deepEqual(await read(streamOf(...single)), answer);
});

test("the last line does not need a line break", async () => {
  assert.deepEqual(await read(streamOf(bytes(JSON.stringify(done)))), [done]);
});

test("nothing is read after done", async () => {
  const kept = { type: "content", content: "kept" };

  const body = [
    kept,
    done,
    { type: "content", content: "late" },
  ];

  assert.deepEqual(await read(streamOf(bytes(body.map(line).join("")))), [
    kept,
    done,
  ]);
});

test("an answer without done has lost its connection", async () => {
  await assert.rejects(
    read(streamOf(bytes(line({ type: "content", content: "half" })))),
    { message: "The connection to the app was lost." }
  );
});

test("a failed request throws the message of the server", async () => {
  await assert.rejects(
    read(Response.json({ error: "No such model" }, { status: 400 })),
    { message: "No such model" }
  );

  await assert.rejects(read(new Response("Bad gateway", { status: 502 })), {
    message: "Bad gateway",
  });

  await assert.rejects(read(new Response("", { status: 500 })), {
    message: "Failed to generate response",
  });
});
