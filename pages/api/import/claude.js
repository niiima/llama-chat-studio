import { dbConnect } from "../../../config/db.js";
import { importChats, isImport } from "../../../lib/claude/importChats.js";
import { sendError } from "../../../lib/db/sendError.js";

export const config = {
  api: { bodyParser: { sizeLimit: "50mb" } },
};

// Adds some chats of a Claude export, as lib/claude/readExport.js reads it.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  // Other websites cannot send this type without permission.
  if (!req.headers["content-type"]?.startsWith("application/json")) {
    return res.status(415).json({
      success: false,
      message: "Chats must be sent as JSON",
    });
  }

  if (!isImport(req.body)) {
    return res.status(400).json({
      success: false,
      message: "These are not chats from a Claude export.",
    });
  }

  try {
    await dbConnect();

    return res
      .status(200)
      .json({ success: true, ...(await importChats(req.body)) });
  } catch (error) {
    return sendError(
      res,
      "/api/import/claude",
      error,
      "The import did not finish. You can safely try again."
    );
  }
}
