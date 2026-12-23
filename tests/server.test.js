import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { sendError } from "../lib/db/sendError.js";
import { readProject } from "../lib/projects/readProject.js";
import { MAX_NAME_LENGTH } from "../lib/projects/projectOptions.js";
import { responseError } from "../lib/responseError.js";
import { engines } from "../model/model.js";

const response = () => ({
  status(code) {
    this.code = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("a database that cannot be reached has its own answer", () => {
  mock.method(console, "warn", () => {});
  mock.method(console, "error", () => {});

  const error = Object.assign(new Error("connect ECONNREFUSED"), {
    name: "MongooseServerSelectionError",
  });

  const lost = sendError(response(), "GET /", error, "Failed");
  assert.equal(lost.code, 503);
  assert.equal(lost.body.code, "database_unavailable");

  const other = sendError(response(), "GET /", new Error("bug"), "Failed");
  assert.equal(other.code, 500);
  assert.equal(other.body.message, "Failed");

  mock.restoreAll();
});

test("the browser gets the message and the code of an error", async () => {
  const error = await responseError(
    Response.json({ message: "Gone", code: "x" }, { status: 503 }),
    "Fallback"
  );

  assert.equal(error.message, "Gone");
  assert.equal(error.code, "x");

  const html = await responseError(new Response("<html>"), "Fallback");
  assert.equal(html.message, "Fallback");
});

test("project fields are checked and trimmed", () => {
  assert.deepEqual(readProject({ name: " Trip ", instructions: " Go " }), {
    fields: { name: "Trip", instructions: "Go" },
  });
  assert.deepEqual(readProject(undefined), { fields: {} });

  const bad = [
    { name: " " },
    { name: "x".repeat(MAX_NAME_LENGTH + 1) },
    { icon: "toString" },
    { color: "no such color" },
    { instructions: 5 },
  ];

  for (const body of bad) assert.ok(readProject(body).problem);
});

test("every model in the list has its own id and key", () => {
  assert.ok(engines.length);

  for (const field of ["id", "key"]) {
    const values = engines.map((engine) => engine[field]);
    assert.equal(new Set(values).size, values.length, field);
  }
});
