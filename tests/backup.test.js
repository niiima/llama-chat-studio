import assert from "node:assert/strict";
import { test } from "node:test";

import {
  backupFileName,
  buildBackup,
  readBackup,
} from "../lib/backup/backupFile.js";

const isId = (value) => typeof value === "number";

const data = {
  projects: [{ _id: 1, name: "Trip", icon: "folder", color: "blue" }],
  chats: [
    {
      _id: 2,
      title: "Hi",
      currentEngine: "model",
      messages: [{ role: "user", content: "Hello", unknown: "kept" }],
    },
  ],
  oldMessages: [{ _id: 3, anything: true }],
  models: [{ _id: 4, name: "Mine", key: "m", url: "" }],
};

test("what is backed up can be read again, unknown fields included", () => {
  const file = JSON.parse(JSON.stringify(buildBackup(data)));

  assert.deepEqual(readBackup(file, isId), { data });
});

test("a missing part is empty", () => {
  const result = readBackup(buildBackup({ chats: data.chats }), isId);

  assert.deepEqual(result.data.projects, []);
  assert.deepEqual(result.data.oldMessages, []);
});

test("other files and newer backups are refused", () => {
  const { problem } = readBackup({ app: "other", data: {} }, isId);
  assert.match(problem, /not a LlamaChat Studio backup/);

  for (const file of [null, [], "text"]) {
    assert.ok(readBackup(file, isId).problem);
  }

  assert.match(
    readBackup({ ...buildBackup(data), version: 999 }, isId).problem,
    /newer version/
  );
});

test("one damaged document refuses the whole backup", () => {
  const [chat] = data.chats;

  const damaged = [
    { ...chat, _id: "no id" },
    { ...chat, messages: undefined },
    { ...chat, messages: [{ content: "no role" }] },
    { ...chat, messages: [{ role: "user", content: 5 }] },
  ];

  for (const bad of damaged) {
    const result = readBackup(buildBackup({ chats: [chat, bad] }), isId);

    assert.match(result.problem, /damaged/);
    assert.equal(result.data, undefined);
  }
});

test("the file name has the local date and time", () => {
  assert.equal(
    backupFileName(new Date(2026, 0, 2, 3, 4, 5)),
    "llamachat-backup-2026-01-02-030405.json"
  );
});
