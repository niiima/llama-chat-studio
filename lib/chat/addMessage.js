import mongoose from "mongoose";

import { dbConnect } from "../../config/db.js";
import ChatSession from "../../models/ChatSession.js";

// MongoDB takes up to 16 MB for a chat. The rest is for answers.
const MAX_CHAT_SIZE = 15 * 1024 * 1024;

const { calculateObjectSize } = mongoose.mongo.BSON;

function titleFrom({ content, files }) {
  const title = (content || files?.[0]?.name || "").replace(/\s+/g, " ").trim();

  return title.length > 50 ? `${title.substring(0, 50)}...` : title;
}

/*
 * Server only. Saves a message in a chat, which is a ChatSession or its
 * id. Returns { message, chat }, or { problem, status }.
 *
 * replaceFrom: drops the message with this id and all messages after
 * it. Saved together with the new message, so the chat never loses
 * messages without a replacement.
 */
export async function addMessage(
  chatOrId,
  {
    role,
    content = "",
    files = [],
    timestamp,
    engine,
    reasoning,
    cutOff = null,
    replaceFrom,
  }
) {
  await dbConnect();

  const chat =
    typeof chatOrId === "string"
      ? await ChatSession.findById(chatOrId)
      : chatOrId;

  if (!chat) return { problem: "Chat not found", status: 404 };

  if (replaceFrom) {
    const index = chat.messages.findIndex(
      (message) => message._id.toString() === replaceFrom
    );

    if (index === -1) {
      return {
        problem: "The message to replace no longer exists",
        status: 409,
      };
    }

    // An automatic title follows the edited first message.
    if (
      role === "user" &&
      !chat.messages
        .slice(0, index)
        .some((message) => message.role === "user") &&
      chat.title === titleFrom(chat.messages[index])
    ) {
      chat.title = "New Chat";
    }

    chat.messages.splice(index);
  }

  const isAnswer = role === "assistant";

  chat.messages.push({
    role,
    content,
    files,
    reasoning: (isAnswer && reasoning) || "",
    timestamp: timestamp || new Date(),
    engine: (isAnswer && engine) || null,
    cutOff: isAnswer ? cutOff : null,
  });

  // The first message of the user becomes the title.
  if (role === "user" && (!chat.title || chat.title === "New Chat")) {
    chat.title = titleFrom({ content, files });
  }

  chat.updatedAt = new Date();

  if (
    files.length &&
    calculateObjectSize(chat.toObject()) > MAX_CHAT_SIZE
  ) {
    return {
      problem: "This chat has no room for more files. Send them in a new chat.",
      status: 413,
    };
  }

  await chat.save();

  return {
    message: chat.messages.at(-1),
    chat: {
      _id: chat._id.toString(),
      title: chat.title,
      currentEngine: chat.currentEngine,
      updatedAt: chat.updatedAt,
      messagesCount: chat.messages.length,
    },
  };
}
