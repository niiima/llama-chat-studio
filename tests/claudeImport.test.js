import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";

import { convertChat } from "../lib/claude/convertChat.js";
import { isImport } from "../lib/claude/importChats.js";
import { inBatches, readExport } from "../lib/claude/readExport.js";

const ROOT = "00000000-0000-4000-8000-000000000000";

const message = (uuid, parent, sender, text, minute, more) => ({
  uuid,
  parent_message_uuid: parent,
  sender,
  text,
  content: [{ type: "text", text }],
  created_at: `2026-01-01T10:${String(minute).padStart(2, "0")}:00Z`,
  ...more,
});

const conversation = (chat_messages, more) => ({
  uuid: "chat-1",
  name: "Trip",
  project_uuid: "project-1",
  created_at: "2026-01-01T10:00:00Z",
  updated_at: "2026-01-01T11:00:00Z",
  chat_messages,
  ...more,
});

const simple = conversation([
  message("a", ROOT, "human", "Where to?", 1),
  message("b", "a", "assistant", "Shiraz", 2),
]);

const contents = ({ chat }) => chat.messages.map(({ content }) => content);

test("a conversation becomes a chat", () => {
  const { chat } = convertChat(simple);

  assert.equal(chat.id, "chat-1");
  assert.equal(chat.title, "Trip");
  assert.equal(chat.projectId, "project-1");
  assert.deepEqual(
    chat.messages.map(({ role, content, engine }) => [role, content, engine]),
    [
      ["user", "Where to?", null],
      ["assistant", "Shiraz", "Claude"],
    ]
  );
});

test("of an edited question, only the newest version is kept", () => {
  const result = convertChat(
    conversation([
      message("a", ROOT, "human", "old question", 1),
      message("b", "a", "assistant", "old answer", 2),
      message("c", ROOT, "human", "new question", 3),
      message("d", "c", "assistant", "new answer", 4),
    ])
  );

  assert.deepEqual(contents(result), ["new question", "new answer"]);
});

test("all messages are kept when their links are broken", () => {
  const result = convertChat(
    conversation([
      message("a", "missing", "human", "one", 1),
      message("b", "missing", "assistant", "two", 2),
    ])
  );

  assert.deepEqual(contents(result), ["one", "two"]);
});

test("thinking, artifacts and attachments carry over", () => {
  const { chat } = convertChat(
    conversation([
      message("a", ROOT, "human", "Read this", 1, {
        attachments: [{ file_name: "a.txt", extracted_content: "has ``` in it" }],
        files: [{ file_name: "a.txt" }, { file_name: "photo.png" }],
      }),
      message("b", "a", "assistant", "", 2, {
        content: [
          { type: "thinking", thinking: "hmm" },
          {
            type: "tool_use",
            name: "artifacts",
            input: { title: "Page", type: "text/html", content: "<p>" },
          },
        ],
      }),
    ])
  );

  const [question, answer] = chat.messages;

  assert.equal(
    question.content,
    [
      "Read this",
      "**a.txt**",
      "````\nhas ``` in it\n````",
      "*(File, not in the export: photo.png)*",
    ].join("\n\n")
  );
  assert.equal(answer.reasoning, "hmm");
  assert.equal(answer.content, "**Page**\n\n```html\n<p>\n```");
});

test("a chat without a name is called after its first question", () => {
  assert.equal(
    convertChat({ ...simple, name: "" }).chat.title,
    "Where to?"
  );
});

test("chats without any text are skipped", () => {
  assert.deepEqual(convertChat(conversation([])), { skipped: "empty" });
  assert.deepEqual(
    convertChat(conversation([message("a", ROOT, "human", "", 1)])),
    { skipped: "empty" }
  );
});

// A ZIP with the fields that readZip looks at.
function zipOf(files) {
  const local = [];
  const central = [];
  let offset = 0;

  for (const [name, text] of Object.entries(files)) {
    const nameBytes = Buffer.from(name);
    const packed = deflateRawSync(Buffer.from(text));

    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(nameBytes.length, 26);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt32LE(offset, 42);

    local.push(header, nameBytes, packed);
    central.push(entry, nameBytes);
    offset += header.length + nameBytes.length + packed.length;
  }

  const list = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...local, list, end]);
}

const projects = [
  { uuid: "project-1", name: "Trips", prompt_template: "Plan well" },
  { uuid: "project-2", name: "Empty" },
];

test("a ZIP is read, with only the projects that have chats", async () => {
  const zip = zipOf({
    "conversations.json": JSON.stringify([simple]),
    "projects.json": JSON.stringify(projects),
    "users.json": "not read, so this may be broken",
  });

  const result = await readExport([new File([zip], "export.zip")]);

  assert.equal(result.chats.length, 1);
  assert.deepEqual(contents({ chat: result.chats[0] }), ["Where to?", "Shiraz"]);
  assert.deepEqual(result.projects, [
    { id: "project-1", name: "Trips", instructions: "Plan well" },
  ]);
  assert.ok(isImport(result));

  await assert.rejects(
    readExport([new File([zip.subarray(0, 60)], "export.zip")]),
    /damaged or incomplete/
  );
});

test("files without chats give a clear error", async () => {
  const json = (value) => new File([JSON.stringify(value)], "a.json");

  await assert.rejects(readExport([json([])]), /No Claude chats/);
  await assert.rejects(readExport([json({ data_files: [] })]), /only lists/);
  await assert.rejects(
    readExport([new File(["{"], "a.json")]),
    /a\.json could not be read/
  );
});

test("the server refuses anything but chats and projects", () => {
  const { chat } = convertChat(simple);
  const [first] = chat.messages;

  assert.ok(isImport({ chats: [chat], projects: [] }));
  assert.ok(!isImport({ chats: [chat] }));
  assert.ok(!isImport(null));
  assert.ok(
    !isImport({
      chats: [{ ...chat, messages: [{ ...first, role: "system" }] }],
      projects: [],
    })
  );
});

test("large imports are split, in order and without losses", () => {
  const chats = Array.from({ length: 5 }, (_, id) => ({
    id,
    text: "x".repeat(1_500_000),
  }));

  const batches = inBatches(chats);

  assert.ok(batches.length > 1);
  assert.deepEqual(batches.flat(), chats);
  assert.deepEqual(inBatches([]), []);
});
