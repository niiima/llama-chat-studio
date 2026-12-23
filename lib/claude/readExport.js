import { convertChat } from "./convertChat.js";
import { isZip, readZip } from "./readZip.js";

// The parts of an export with chats or projects, by their file name.
const isWanted = (name) =>
  /\.json$/i.test(name) &&
  /(^|\/)(conversations|projects)[^/]*(\/|\.json$)/i.test(name);

const isObject = (value) => Boolean(value) && typeof value === "object";

function parse(json, name) {
  try {
    return JSON.parse(json);
  } catch {
    throw new Error(`${name} could not be read. It may be incomplete.`);
  }
}

async function readParts(file) {
  if (!(await isZip(file))) {
    return [parse(await file.text(), file.name)];
  }

  const parts = [];

  // One after another: each can be large.
  for (const entry of await readZip(file)) {
    if (isWanted(entry.name)) {
      parts.push(parse(await entry.readText(), entry.name));
    }
  }

  return parts;
}

/*
 * Reads the files of a claude.ai export, in the browser. Pictures,
 * tool results and other versions of a message are left out here, so
 * they are never sent. Returns { chats, projects, empty, large }.
 */
export async function readExport(files) {
  const chats = new Map();
  const projects = new Map();
  const skipped = { empty: 0, large: 0 };
  let isManifest = false;

  for (const file of files) {
    for (const part of await readParts(file)) {
      if (Array.isArray(part?.data_files)) isManifest = true;

      for (const item of Array.isArray(part) ? part : [part]) {
        if (!isObject(item) || typeof item.uuid !== "string") continue;

        if (Array.isArray(item.chat_messages)) {
          const result = convertChat(item);

          if (result.chat) chats.set(item.uuid, result.chat);
          else skipped[result.skipped] += 1;
        } else if (typeof item.name === "string") {
          projects.set(item.uuid, {
            id: item.uuid,
            name: item.name,
            instructions:
              typeof item.prompt_template === "string"
                ? item.prompt_template
                : "",
          });
        }
      }
    }
  }

  if (!chats.size) {
    throw new Error(
      isManifest
        ? "This file only lists the downloads. Choose the ZIP whose name starts with “conversations”."
        : "No Claude chats were found in this file."
    );
  }

  // Only projects that would not be empty here.
  const used = new Set([...chats.values()].map((chat) => chat.projectId));

  return {
    chats: [...chats.values()],
    projects: [...projects.values()].filter(({ id }) => used.has(id)),
    ...skipped,
  };
}

const BATCH_CHARACTERS = 4 * 1024 * 1024;

// Groups of chats that are small enough for one request.
export function inBatches(chats) {
  const batches = [];
  let size = Infinity;

  for (const chat of chats) {
    const length = JSON.stringify(chat).length;

    if (size + length > BATCH_CHARACTERS) {
      batches.push([]);
      size = 0;
    }

    batches.at(-1).push(chat);
    size += length;
  }

  return batches;
}
