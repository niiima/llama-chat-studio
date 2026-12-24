import { dbConnect } from "../../config/db.js";
import LlamaModel from "../../models/LlamaModel.js";

/*
 * Server only. The address for a model. It comes from the database,
 * never from the request, so a request cannot choose where the app
 * connects to.
 */
export async function serverOfModel(key) {
  try {
    await dbConnect();

    const model = await LlamaModel.findOne({ key: String(key) }).lean();

    if (model?.url) return model.url;
  } catch (error) {
    // The models in model/model.js work without the database.
    console.warn("serverOfModel:", error.message);
  }

  return process.env.LLAMA_CPP_URL;
}
