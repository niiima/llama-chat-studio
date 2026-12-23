import { dbConnect } from "../../config/db.js";

import {
  createBackup,
  restoreBackup,
} from "../../lib/backup/backupDatabase.js";
import { backupFileName } from "../../lib/backup/backupFile.js";
import { sendError } from "../../lib/db/sendError.js";

export const config = {
  api: {
    bodyParser: { sizeLimit: "500mb" },
    responseLimit: false,
  },
};

export default async function handler(req, res) {
  try {
    await dbConnect();

    // Everything in one file.
    if (req.method === "GET") {
      const backup = await createBackup();

      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${backupFileName()}"`
      );

      return res.status(200).send(backup);
    }

    // Adds what is missing from such a file.
    if (req.method === "POST") {
      // Other websites cannot send this type without permission.
      if (!req.headers["content-type"]?.startsWith("application/json")) {
        return res.status(415).json({
          success: false,
          message: "A backup must be sent as JSON",
        });
      }

      const { problem, ...result } = await restoreBackup(req.body);

      if (problem) {
        return res.status(400).json({
          success: false,
          message: problem,
        });
      }

      return res.status(200).json({ success: true, ...result });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    return sendError(
      res,
      "/api/backup",
      error,
      req.method === "POST"
        ? "The backup was not fully restored. You can safely try again."
        : "The backup could not be made"
    );
  }
}
