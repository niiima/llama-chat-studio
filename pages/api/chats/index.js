import { dbConnect } from "../../../config/db.js";
import ChatSession from "../../../models/ChatSession.js";
import { projectExists } from "../../../lib/projects/projectExists.js";

export default async function handler(req, res) {
  try {
    await dbConnect();

    // ==========================================
    // GET /api/chats
    // ==========================================

    if (req.method === "GET") {
      const chats = await ChatSession.find({})
        .select(
          "_id title pinned archived projectId currentEngine createdAt updatedAt messages"
        )
        .sort({ updatedAt: -1 })
        .lean();

      const chatList = chats.map((chat) => ({
        _id: chat._id.toString(),
        title: chat.title,
        pinned: Boolean(chat.pinned),
        archived: Boolean(chat.archived),
        projectId: chat.projectId || null,
        currentEngine: chat.currentEngine,
        createdAt: chat.createdAt,
        updatedAt: chat.updatedAt,
        messagesCount: chat.messages?.length || 0,
      }));

      return res.status(200).json({
        success: true,
        chats: chatList,
      });
    }

    // ==========================================
    // POST /api/chats
    // ==========================================

    if (req.method === "POST") {
      const {
        currentEngine,
        settings,
        projectId = null,
      } = req.body || {};

      if (!currentEngine) {
        return res.status(400).json({
          success: false,
          message: "currentEngine is required",
        });
      }

      if (projectId && !(await projectExists(projectId))) {
        return res.status(400).json({
          success: false,
          message: "Project not found",
        });
      }

      const chat = await ChatSession.create({
        title: "New Chat",
        projectId,
        currentEngine,
        settings: settings || {},
        messages: [],
      });

      return res.status(201).json({
        success: true,
        chat: {
          _id: chat._id.toString(),
          title: chat.title,
          pinned: chat.pinned,
          projectId: chat.projectId,
          currentEngine: chat.currentEngine,
          createdAt: chat.createdAt,
          updatedAt: chat.updatedAt,
          messagesCount: 0,
          settings: chat.settings,
        },
      });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    console.error("Chat API error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to process chat request",
      error: error.message,
    });
  }
}