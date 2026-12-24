const APP = "llama-chat-studio";

// Raise it when older versions of the app cannot read the file.
const VERSION = 1;

// The kinds of documents in a backup, in the order they are restored.
export const BACKUP_PARTS = [
  "projects",
  "chats",
  "oldMessages",
  "models",
];

const isObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const isText = (value) => value == null || typeof value === "string";

const isChat = ({ title, currentEngine, messages }) =>
  isText(title) &&
  isText(currentEngine) &&
  Array.isArray(messages) &&
  messages.every(
    (message) =>
      isObject(message) &&
      typeof message.role === "string" &&
      isText(message.content) &&
      (message.files == null || Array.isArray(message.files)) &&
      isText(message.reasoning)
  );

const isProject = ({ name, icon, color, instructions }) =>
  typeof name === "string" &&
  typeof icon === "string" &&
  typeof color === "string" &&
  isText(instructions);

const isModel = ({ name, key, url }) =>
  typeof name === "string" && typeof key === "string" && isText(url);

const CHECKS = { chats: isChat, projects: isProject, models: isModel };

export function backupFileName(date = new Date()) {
  const [year, month, day, hour, minute, second] = [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  ].map((part) => String(part).padStart(2, "0"));

  return `llamachat-backup-${year}-${month}-${day}-${hour}${minute}${second}.json`;
}

// data: a list of documents for each of BACKUP_PARTS.
export function buildBackup(data) {
  return {
    app: APP,
    version: VERSION,
    createdAt: new Date().toISOString(),
    data,
  };
}

/*
 * Checks a backup before anything is restored from it. isId tells
 * whether a value is a database id. Returns { data } or { problem }.
 */
export function readBackup(backup, isId) {
  if (!isObject(backup) || backup.app !== APP || !isObject(backup.data)) {
    return { problem: "This file is not a LlamaChat Studio backup." };
  }

  if (!Number.isInteger(backup.version) || backup.version > VERSION) {
    return {
      problem: "This backup was made by a newer version of the app.",
    };
  }

  const data = {};

  for (const part of BACKUP_PARTS) {
    const documents = backup.data[part] ?? [];

    const isValid =
      Array.isArray(documents) &&
      documents.every(
        (document) =>
          isObject(document) &&
          isId(document._id) &&
          (CHECKS[part]?.(document) ?? true)
      );

    if (!isValid) {
      return {
        problem: "This backup is damaged. Nothing was restored.",
      };
    }

    data[part] = documents;
  }

  return { data };
}
