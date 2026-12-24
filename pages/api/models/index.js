import { dbConnect } from "../../../config/db.js";
import LlamaModel from "../../../models/LlamaModel.js";
import { engines } from "../../../model/model.js";
import { sendError } from "../../../lib/db/sendError.js";
import { readModel, serverUrl } from "../../../lib/llama/server.js";

export default async function handler(req, res) {
  try {
    await dbConnect();

    if (req.method === "GET") {
      const models = await LlamaModel.find({}).sort({ createdAt: 1 }).lean();

      return res.status(200).json({ success: true, models });
    }

    if (req.method === "POST") {
      const { fields, problem } = readModel(req.body);

      const taken =
        fields &&
        (engines.some((engine) => engine.key === fields.key) ||
          (await LlamaModel.exists({ key: fields.key })));

      if (problem || taken) {
        return res.status(400).json({
          success: false,
          message: problem || "A model with this id is already in the list.",
        });
      }

      // The server of .env stays the default, also when .env changes.
      if (fields.url === serverUrl(process.env.LLAMA_CPP_URL)) {
        fields.url = "";
      }

      const model = await LlamaModel.create(fields);

      return res.status(201).json({ success: true, model });
    }

    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  } catch (error) {
    return sendError(res, "/api/models", error, "The model was not saved");
  }
}
