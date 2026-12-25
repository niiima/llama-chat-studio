import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mock, test } from "node:test";

import {
  findAnswer,
  generate,
  reserveAnswer,
  stopAnswer,
  watchAnswer,
} from "../lib/llama/answers.js";
import { streamAnswer } from "../lib/llama/streamAnswer.js";

mock.method(console, "error", () => {});

const delta = (content) => ({ choices: [{ delta: { content } }] });
const end = (finish_reason) => ({ choices: [{ delta: {}, finish_reason }] });

// What streamAnswer yields for these server events, or its error.
async function ask(...events) {
  const server = createServer((req, res) => {
    for (const event of events) {
      res.write(
        `data: ${typeof event === "string" ? event : JSON.stringify(event)}\n\n`
      );
    }
    res.end();
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const received = [];

  try {
    const url = `http://127.0.0.1:${server.address().port}`;

    for await (const event of streamAnswer({}, undefined, url)) {
      received.push(event);
    }
  } catch (error) {
    received.push(error.message);
  } finally {
    server.close();
  }

  return received;
}

const text = { type: "content", content: "Hi" };

test("a complete answer, with usage after the finish reason", async () => {
  assert.deepEqual(
    await ask(delta(null), delta("Hi"), end("stop"), { choices: [] }, "[DONE]"),
    [text, { type: "end", reason: "stop" }]
  );
});

test("an answer cut off by its length limit says so", async () => {
  assert.deepEqual(await ask(delta("Hi"), end("length"), "[DONE]"), [
    text,
    { type: "end", reason: "length" },
  ]);
});

test("an answer that breaks off or reports an error fails", async () => {
  assert.deepEqual(await ask(delta("Hi")), [
    text,
    "The model server stopped before the answer was complete.",
  ]);

  assert.deepEqual(
    await ask(delta("Hi"), { error: { message: "out of memory" } }),
    [text, "out of memory"]
  );
});

// Runs an answer with a stand-in for the model and the database.
async function run(job, stream, { chatId = "chat", during } = {}) {
  const answer = reserveAnswer(chatId, job);
  const saved = [];
  const events = [];

  watchAnswer(answer, (event) => events.push(event));

  await generate(answer, {
    engine: "model",
    stream: async function* (payload, signal) {
      yield* stream(signal);
    },
    save: async (message) => {
      saved.push(message);
      during?.(message);
      return { message, chat: {} };
    },
  });

  return { saved, notice: events.at(-1).notice, events };
}

const broken = async function* () {
  yield text;
  throw new Error("gone");
};

const whole = (reason) =>
  async function* () {
    yield text;
    yield { type: "end", reason };
  };

test("an answer is saved without anyone watching", async () => {
  const answer = reserveAnswer("alone", { type: "answer" });
  const saved = [];

  await generate(answer, {
    engine: "model",
    stream: whole("stop"),
    save: async (message) => (saved.push(message), { message, chat: {} }),
  });

  assert.equal(saved[0].content, "Hi");
  assert.equal(saved[0].cutOff, null);
  assert.equal(findAnswer("alone"), undefined);
});

test("a broken answer is marked", async () => {
  const { saved, notice } = await run({ type: "answer" }, broken);

  assert.equal(saved[0].cutOff, "error");
  assert.match(notice.text, /gone/);
  assert.equal(notice.canRetry, false);
});

test("a broken answer does not replace a good one", async () => {
  const job = { type: "regenerate", messageId: "old" };
  const { saved, notice } = await run(job, broken);

  assert.deepEqual(saved, []);
  assert.equal(notice.canRetry, true);

  const good = await run(job, whole("length"));

  assert.equal(good.saved[0].replaceFrom, "old");
  assert.equal(good.saved[0].cutOff, "length");
  assert.equal(good.notice, null);
});

test("an edit is saved only once its answer starts", async () => {
  const job = { type: "edit", messageId: "old", content: "new", files: [] };

  const down = await run(job, async function* () {
    throw new Error("down");
  });

  assert.deepEqual(down.saved, []);
  assert.equal(down.notice.isEditSaved, false);

  const { saved } = await run(job, whole("stop"));

  assert.deepEqual(
    saved.map(({ role, replaceFrom }) => [role, replaceFrom]),
    [
      ["user", "old"],
      ["assistant", undefined],
    ]
  );
});

test("a stopped answer is kept as far as it came", async () => {
  const { saved, notice } = await run(
    { type: "answer" },
    async function* (signal) {
      yield text;
      stopAnswer("stopped");
      signal.throwIfAborted();
    },
    { chatId: "stopped" }
  );

  assert.equal(saved[0].content, "Hi");
  assert.equal(notice, null);
});

test("a chat has one answer at a time, and a late watcher sees all", () => {
  const answer = reserveAnswer("busy", { type: "answer" });

  assert.equal(reserveAnswer("busy", { type: "answer" }), null);

  answer.content = "so far";

  const events = [];
  watchAnswer(answer, (event) => events.push(event));

  assert.equal(events[0].type, "start");
  assert.equal(events[0].content, "so far");
});
