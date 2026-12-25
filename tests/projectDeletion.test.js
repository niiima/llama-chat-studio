import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkDeletion,
  isProjectName,
} from "../lib/projects/projectDeletion.js";

const project = { name: "Trip (2026)", chatCount: 3 };

test("a project with chats needs its name and the right number", () => {
  assert.equal(
    checkDeletion(project, { name: "Trip (2026)", chatCount: 3 }),
    null
  );

  for (const name of [undefined, "", "Trip", "Trip (2026) b", 5]) {
    assert.equal(checkDeletion(project, { name, chatCount: 3 }).status, 400);
  }
});

test("a number that is not true anymore deletes nothing", () => {
  const { status, problem } = checkDeletion(project, {
    name: "Trip (2026)",
    chatCount: 2,
  });

  assert.equal(status, 409);
  assert.match(problem, /3 chats now, not 2/);

  // It was empty when the person agreed.
  assert.equal(checkDeletion(project, { chatCount: 0 }).status, 409);
});

test("a request without a confirmation deletes nothing", () => {
  const empty = { name: "Empty", chatCount: 0 };

  for (const body of [undefined, null, "", {}, { chatCount: "0" }]) {
    assert.equal(checkDeletion(empty, body).status, 400);
  }

  assert.equal(checkDeletion(empty, { chatCount: 0 }), null);
});

test("a name can be typed with other spaces, letters and case", () => {
  assert.ok(isProjectName("  my  SHOP ", "My shop"));
  assert.ok(isProjectName("كتاب هاي من", "کتاب\u200cهای من"));
  assert.ok(!isProjectName("کتاب", "کتاب\u200cهای من"));
  assert.ok(!isProjectName("aXb", "a.b"));
});
