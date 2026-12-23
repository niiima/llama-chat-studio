import { dbConnect } from "../../../config/db.js";
import ChatSession from "../../../models/ChatSession.js";
import {
  findSnippet,
  searchPattern,
} from "../../../lib/chat/searchPattern.js";
import { sendError } from "../../../lib/db/sendError.js";

const MAX_LENGTH = 200;

// The chats with a message that contains ?q=, and where it is.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  const { q } = req.query;
  const pattern =
    typeof q === "string" && q.length <= MAX_LENGTH ? searchPattern(q) : "";

  if (!pattern) {
    return res.status(400).json({
      success: false,
      message: `q must be a text of 1 to ${MAX_LENGTH} characters`,
    });
  }

  try {
    await dbConnect();

    const found = await ChatSession.aggregate([
      { $match: { "messages.content": { $regex: pattern, $options: "i" } } },
      {
        $project: {
          hits: {
            $filter: {
              input: "$messages",
              cond: {
                $regexMatch: {
                  input: { $ifNull: ["$$this.content", ""] },
                  regex: pattern,
                  options: "i",
                },
              },
            },
          },
        },
      },
      {
        $project: {
          count: { $size: "$hits" },
          first: { $arrayElemAt: ["$hits", 0] },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      results: found.map(({ _id, count, first }) => ({
        chatId: _id,
        messageId: first._id,
        count,
        snippet: findSnippet(first.content, pattern),
      })),
    });
  } catch (error) {
    return sendError(
      res,
      "/api/chats/search",
      error,
      "The messages could not be searched"
    );
  }
}
