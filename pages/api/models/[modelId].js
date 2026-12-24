import mongoose from "mongoose";

import { dbConnect } from "../../../config/db.js";
import LlamaModel from "../../../models/LlamaModel.js";
import { sendError } from "../../../lib/db/sendError.js";

export default async function handler(req, res) {
  if (req.method !== "DELETE") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  try {
    await dbConnect();

    const { modelId } = req.query;

    if (mongoose.isValidObjectId(modelId)) {
      await LlamaModel.findByIdAndDelete(modelId);
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    return sendError(
      res,
      "/api/models/[modelId]",
      error,
      "The model was not removed"
    );
  }
}
