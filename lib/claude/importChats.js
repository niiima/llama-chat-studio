import ChatSession from "../../models/ChatSession.js";
import Project from "../../models/Project.js";
import { engines } from "../../model/model.js";

import {
  DEFAULT_ICON,
  MAX_INSTRUCTIONS_LENGTH,
  MAX_NAME_LENGTH,
  PROJECT_ICONS,
} from "../projects/projectOptions.js";

import { CLAUDE } from "./convertChat.js";

const APP = "claude";

// For the next answer. Claude itself does not run here.
const engine = engines.find(({ id }) => id === 0) || engines[0];

const isText = (value) => typeof value === "string";

const toDate = (value) => {
  const date = new Date(value ?? NaN);

  return Number.isNaN(date.getTime()) ? undefined : date;
};

const isChat = (chat) =>
  isText(chat?.id) &&
  isText(chat.title) &&
  Array.isArray(chat.messages) &&
  chat.messages.every(
    (message) =>
      ["user", "assistant"].includes(message?.role) &&
      isText(message.content) &&
      message.content !== ""
  );

const isProject = (project) =>
  isText(project?.id) &&
  isText(project.name) &&
  isText(project.instructions);

export const isImport = (body) =>
  Array.isArray(body?.chats) &&
  Array.isArray(body.projects) &&
  body.chats.every(isChat) &&
  body.projects.every(isProject);

async function addProjects(projects) {
  let shortened = 0;

  for (const { id, name, instructions } of projects) {
    if (await Project.exists({ "source.app": APP, "source.id": id })) {
      continue;
    }

    if (instructions.length > MAX_INSTRUCTIONS_LENGTH) shortened += 1;

    await Project.create({
      name: name.trim().slice(0, MAX_NAME_LENGTH) || "Claude project",
      icon: DEFAULT_ICON,
      color: PROJECT_ICONS[DEFAULT_ICON],
      instructions: instructions.slice(0, MAX_INSTRUCTIONS_LENGTH),
      source: { app: APP, id },
    });
  }

  return shortened;
}

// Whether something was written or answered here after the import.
const wasContinued = ({ source, messages }) =>
  messages.length !== source.messages ||
  messages.some(
    ({ role, engine: name }) => role === "assistant" && name !== CLAUDE
  );

/*
 * Adds chats from a Claude export. A chat that was imported before is
 * brought up to date, unless it was continued here. body: see isImport.
 */
export async function importChats({ chats, projects }) {
  const counts = { added: 0, updated: 0, kept: 0, continued: 0 };

  const shortened = await addProjects(projects);

  const known = await Project.find({
    "source.app": APP,
    "source.id": { $in: chats.map((chat) => chat.projectId) },
  }).lean();

  const projectIds = new Map(
    known.map((project) => [project.source.id, project._id])
  );

  for (const chat of chats) {
    const updatedAt = toDate(chat.updatedAt) || new Date();

    const source = {
      app: APP,
      id: chat.id,
      updatedAt,
      messages: chat.messages.length,
    };

    const messages = chat.messages.map((message) => ({
      role: message.role,
      content: message.content,
      reasoning: isText(message.reasoning) ? message.reasoning : "",
      engine: message.role === "assistant" ? CLAUDE : null,
      timestamp: toDate(message.timestamp) || updatedAt,
    }));

    const existing = await ChatSession.findOne({
      "source.app": APP,
      "source.id": chat.id,
    })
      .select("source messages.role messages.engine")
      .lean();

    if (!existing) {
      await ChatSession.create({
        title: chat.title,
        projectId: projectIds.get(chat.projectId) || null,
        currentEngine: engine.key,
        createdAt: toDate(chat.createdAt) || updatedAt,
        updatedAt,
        source,
        messages,
      });

      counts.added += 1;
    } else if (updatedAt <= existing.source.updatedAt) {
      counts.kept += 1;
    } else if (wasContinued(existing)) {
      counts.continued += 1;
    } else {
      await ChatSession.updateOne(
        { _id: existing._id },
        { $set: { messages, source, updatedAt } }
      );

      counts.updated += 1;
    }
  }

  return { ...counts, shortened };
}
