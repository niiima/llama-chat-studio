import { dbConnect } from "../../config/db.js";
import AppSettings from "../../models/AppSettings.js";
import { sendError } from "../../lib/db/sendError.js";
import {
  isModelName,
  MODEL_NAME_PROBLEM,
  serverUrl,
} from "../../lib/llama/server.js";

// { llamaUrl: as saved, envUrl: what is used while that is empty }
export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "PUT") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  try {
    await dbConnect();

    let settings;

    if (req.method === "PUT") {
      const address = String(req.body?.llamaUrl ?? "").trim();
      const llamaUrl = address ? serverUrl(address) : "";

      if (llamaUrl === null) {
        return res.status(400).json({
          success: false,
          message: isModelName(address)
            ? MODEL_NAME_PROBLEM
            : "This is not a server address.",
        });
      }

      settings = await AppSettings.findByIdAndUpdate(
        "app",
        { llamaUrl },
        { upsert: true, returnDocument: "after" }
      ).lean();
    } else {
      settings = await AppSettings.findById("app").lean();
    }

    return res.status(200).json({
      success: true,
      llamaUrl: settings?.llamaUrl || "",
      envUrl: process.env.LLAMA_CPP_URL || "",
    });
  } catch (error) {
    return sendError(res, "/api/settings", error, "The setting was not saved");
  }
}
