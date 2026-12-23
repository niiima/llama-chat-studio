import { dbConnect } from "../../../../../config/db.js";
import ChatSession from "../../../../../models/ChatSession.js";
import mongoose from "mongoose";
import { sendError } from "../../../../../lib/db/sendError.js";
import { readFiles } from "../../../../../lib/files/fileRules.js";

export const config = {
  // Images are sent as text inside the JSON.
  api: { bodyParser: { sizeLimit: "30mb" } },
};

// MongoDB takes up to 16 MB for a chat. The rest is for answers.
const MAX_CHAT_SIZE = 15 * 1024 * 1024;

const { calculateObjectSize } = mongoose.mongo.BSON;

function titleFrom({ content, files }) {
  const title = (content || files?.[0]?.name || "").replace(/\s+/g, " ").trim();

  return title.length > 50
    ? `${title.substring(0, 50)}...`
    : title;
}

export default async function handler(req, res) {
  try {
    await dbConnect();

    const { chatId } = req.query;

    if (!chatId) {
      return res.status(400).json({
        success: false,
        message: "chatId is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(chatId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid chat ID",
      });
    }

    const chat = await ChatSession.findById(chatId);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    // ==========================================
    // GET MESSAGES
    // GET /api/chats/:chatId/messages
    // ==========================================

    if (req.method === "GET") {
      return res.status(200).json({
        success: true,
        messages: chat.messages,
      });
    }

    // ==========================================
    // POST MESSAGE
    // POST /api/chats/:chatId/messages
    // ==========================================

    if (req.method === "POST") {
      const {
        role,
        content = "",
        timestamp,
        engine,
        reasoning,
        replaceFrom,
      } = req.body || {};

      const { files, problem } = readFiles(req.body?.files);

      if (problem) {
        return res.status(400).json({
          success: false,
          message: problem,
        });
      }

      if (!role || (!content && !files.length)) {
        return res.status(400).json({
          success: false,
          message: "role and content are required",
        });
      }

      if (role !== "user" && files.length) {
        return res.status(400).json({
          success: false,
          message: "Files are only allowed for user messages",
        });
      }

      if (
        !["user", "assistant", "system"].includes(role)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid message role",
        });
      }

      // ------------------------------------------
      // Engine rules
      // ------------------------------------------

      if (
        role !== "assistant" &&
        engine !== undefined &&
        engine !== null
      ) {
        return res.status(400).json({
          success: false,
          message:
            "engine is only allowed for assistant messages",
        });
      }

      if (
        role === "assistant" &&
        (!engine || typeof engine !== "string")
      ) {
        return res.status(400).json({
          success: false,
          message:
            "engine is required for assistant messages",
        });
      }

      // ------------------------------------------
      // Replace (regenerate, edit and resend)
      //
      // Drops the message with this id and all messages
      // after it. Saved together with the new message, so
      // the chat never loses messages without a replacement.
      // ------------------------------------------

      if (replaceFrom) {
        const index = chat.messages.findIndex(
          (message) =>
            message._id.toString() === replaceFrom
        );

        if (index === -1) {
          return res.status(409).json({
            success: false,
            message:
              "The message to replace no longer exists",
          });
        }

        // An automatic title follows the edited first message.
        if (
          role === "user" &&
          !chat.messages
            .slice(0, index)
            .some((message) => message.role === "user") &&
          chat.title ===
            titleFrom(chat.messages[index])
        ) {
          chat.title = "New Chat";
        }

        chat.messages.splice(index);
      }

      // ------------------------------------------
      // Save message
      // ------------------------------------------

      chat.messages.push({
        role,
        content,
        files,
        reasoning:
          role === "assistant"
            ? reasoning || ""
            : "",
        timestamp: timestamp || new Date(),
        engine:
          role === "assistant"
            ? engine || null
            : null,
      });

      // ------------------------------------------
      // First user message becomes title
      // ------------------------------------------

      if (
        role === "user" &&
        (!chat.title || chat.title === "New Chat")
      ) {
        chat.title = titleFrom({ content, files });
      }

      chat.updatedAt = new Date();

      if (
        files.length &&
        calculateObjectSize(chat.toObject()) > MAX_CHAT_SIZE
      ) {
        return res.status(413).json({
          success: false,
          message:
            "This chat has no room for more files. Send them in a new chat.",
        });
      }

      await chat.save();

      const savedMessage =
        chat.messages[chat.messages.length - 1];

      return res.status(201).json({
        success: true,
        message: savedMessage,
        chat: {
          _id: chat._id.toString(),
          title: chat.title,
          currentEngine: chat.currentEngine,
          updatedAt: chat.updatedAt,
          messagesCount: chat.messages.length,
        },
      });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    return sendError(
      res,
      "/api/chats/:chatId/messages",
      error,
      "Failed to process chat messages request"
    );
  }
}