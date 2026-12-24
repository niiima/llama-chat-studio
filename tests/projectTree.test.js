import assert from "node:assert/strict";
import { test } from "node:test";

import { projectTree } from "../lib/chat/projectTree.js";

const now = new Date(2026, 5, 30, 13);
const at = (day) => new Date(2026, 5, day, 12);

const projects = [{ _id: "p1" }, { _id: "p2" }];

const chats = [
  { _id: "older", projectId: "p1", updatedAt: at(1) },
  { _id: "newer", projectId: "p1", updatedAt: at(30) },
  { _id: "pinned", projectId: "p1", updatedAt: at(2), pinned: true },
  { _id: "loose", projectId: null, updatedAt: at(30) },
  { _id: "lost", projectId: "gone", updatedAt: at(29) },
];

const ids = (list) => list.map((chat) => chat._id);

test("chats of a project are listed under it, not with the others", () => {
  const { branches, groups } = projectTree(chats, projects, { now });

  assert.deepEqual(
    branches.map((branch) => [branch.project._id, ids(branch.chats)]),
    [
      ["p1", ["pinned", "newer", "older"]],
      ["p2", []],
    ]
  );

  assert.deepEqual(
    groups.map((group) => [group.name, ids(group.chats)]),
    [
      ["Today", ["loose"]],
      ["Yesterday", ["lost"]],
    ]
  );
});

test("a search leaves out projects without a match", () => {
  const { branches } = projectTree(chats, projects, {
    isFiltered: true,
    now,
  });

  assert.deepEqual(
    branches.map((branch) => branch.project._id),
    ["p1"]
  );
});
