import assert from "node:assert/strict";
import { test } from "node:test";

import { groupChats } from "../lib/chat/groupChats.js";
import { findSnippet, searchPattern } from "../lib/chat/searchPattern.js";
import { getDirection } from "../lib/chat/textDirection.js";

const finds = (query, text) =>
  new RegExp(searchPattern(query), "iu").test(text);

test("chats are grouped by day, with pinned chats first", () => {
  // Local time, because the groups follow the calendar of the person.
  const at = (day, hour = 12) => new Date(2026, 5, day, hour);

  const groups = groupChats(
    [
      { id: "old", updatedAt: new Date(2026, 1, 3) },
      { id: "yesterday", updatedAt: at(29, 23) },
      { id: "week", updatedAt: at(24) },
      { id: "month", updatedAt: at(5) },
      { id: "morning", updatedAt: at(30, 1) },
      { id: "noon", updatedAt: at(30, 12) },
      { id: "pinned", updatedAt: at(1), pinned: true },
    ],
    at(30, 13)
  );

  assert.deepEqual(
    groups.map(({ name, chats }) => [name, chats.map(({ id }) => id)]),
    [
      ["Pinned", ["pinned"]],
      ["Today", ["noon", "morning"]],
      ["Yesterday", ["yesterday"]],
      ["Last 7 days", ["week"]],
      ["Last 30 days", ["month"]],
      ["February 2026", ["old"]],
    ]
  );
});

test("search treats Persian and Arabic letters alike", () => {
  assert.ok(finds("كتاب", "یک کتاب خوب"));
  assert.ok(finds("ایرانی", "ايراني"));
});

test("search takes a space for a zero-width non-joiner", () => {
  assert.ok(finds("می خواهم", "می\u200cخواهم"));
  assert.ok(finds("می\u200cخواهم", "می خواهم"));
});

test("search takes signs literally", () => {
  assert.ok(finds("a.b (c)", "see A.B (C) here"));
  assert.ok(!finds("a.b", "axb"));
});

test("a snippet has the match with some text around it", () => {
  assert.deepEqual(findSnippet("one\ntwo three", "two"), {
    before: "one ",
    match: "two",
    after: " three",
  });

  const { before, after } = findSnippet(
    `${"👋".repeat(100)}needle${"x".repeat(500)}`,
    "needle"
  );

  assert.equal(before, `…${"👋".repeat(30)}`);
  assert.equal(after, "x".repeat(90));
  assert.equal(findSnippet("nothing here", "needle"), null);
});

test("the direction follows most of the words", () => {
  assert.equal(getDirection("Hello world"), "ltr");
  assert.equal(getDirection("سلام دنیا"), "rtl");
  assert.equal(getDirection("React یک کتابخانه است"), "rtl");
  assert.equal(getDirection("The word سلام means hello in Persian"), "ltr");
  assert.equal(getDirection("این کد: `const a = one two three four`"), "rtl");
  assert.equal(getDirection("123 !"), null);
  assert.equal(getDirection(undefined), null);
});
