import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isModelName,
  readModel,
  readServerModels,
  serverUrl,
  toEngine,
} from "../lib/llama/server.js";

test("a port or an address becomes a server URL", () => {
  assert.equal(serverUrl("8080"), "http://127.0.0.1:8080");
  assert.equal(serverUrl("localhost:8080/v1/"), "http://localhost:8080");
  assert.equal(serverUrl("https://host/llama/"), "https://host/llama");
  assert.equal(serverUrl("file:///etc/passwd"), null);
  assert.equal(serverUrl("http://"), null);
  assert.equal(serverUrl(" "), null);
});

test("a model's name is not taken for an address", () => {
  for (const name of [
    "gemma-4-26B-A4B-it-qat-UD-Q4_K_XL",
    "gemma-4-26b.gguf",
    "D:\\models\\qwen.gguf",
  ]) {
    assert.ok(isModelName(name), name);
    assert.equal(serverUrl(name), null);
  }

  for (const address of ["8080", "localhost", "my-server", "a_b:8080"]) {
    assert.ok(!isModelName(address), address);
  }
});

test("only models that answer in text are offered", () => {
  const models = readServerModels({
    data: [
      { id: "D:\\models\\qwen-Q4.gguf", meta: { n_ctx: 16128 } },
      { id: "painter", architecture: { output_modalities: ["image"] } },
      { id: "helper", helper: true },
    ],
  });

  assert.deepEqual(models, [
    { key: "D:\\models\\qwen-Q4.gguf", name: "qwen-Q4", maxTokens: 16128 },
  ]);
  assert.deepEqual(readServerModels({}), []);
});

test("an added model is checked and fits the model list", () => {
  const { fields } = readModel({ key: " m ", address: "8081" });

  assert.deepEqual(fields, {
    name: "m",
    key: "m",
    url: "http://127.0.0.1:8081",
    maxTokens: 8192,
  });

  for (const body of [
    {},
    { key: "m", address: "ftp://x" },
    { key: "m", maxTokens: 10 },
  ]) {
    assert.ok(readModel(body).problem);
  }

  const engine = toEngine({ _id: 1, ...fields, maxTokens: 1024 });
  assert.equal(engine.max_response_tokens, 512);
});
