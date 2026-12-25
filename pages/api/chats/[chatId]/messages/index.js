import { dbConnect } from "../../../../../config/db.js";
import ChatSession from "../../../../../models/ChatSession.js";
import mongoose from "mongoose";
import { sendError } from "../../../../../lib/db/sendError.js";
import { addMessage } from "../../../../../lib/chat/addMessage.js";
import { readFiles } from "../../../../../lib/files/fileRules.js";

export const config = {
  // Images are sent as text inside the JSON.
  api: { bodyParser: { sizeLimit: "30mb" } },
};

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

      const saved = await addMessage(chat, {
        role,
        content,
        files,
        timestamp,
        engine,
        reasoning,
        replaceFrom,
      });

      if (saved.problem) {
        return res.status(saved.status).json({
          success: false,
          message: saved.problem,
        });
      }

      return res.status(201).json({ success: true, ...saved });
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