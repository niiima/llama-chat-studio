import { dbConnect } from "../../config/db.js";
import AppSettings from "../../models/AppSettings.js";
import LlamaModel from "../../models/LlamaModel.js";

/*
 * Server only. Addresses come from the database or .env, never from a
 * chat request, so that request cannot choose where the app connects.
 */

// The server from the settings, or else from .env.
export async function defaultServer() {
  await dbConnect();

  const settings = await AppSettings.findById("app").lean();

  return settings?.llamaUrl || process.env.LLAMA_CPP_URL;
}

export async function serverOfModel(key) {
  try {
    await dbConnect();

    const model = await LlamaModel.findOne({ key: String(key) }).lean();

    return model?.url || (await defaultServer());
  } catch (error) {
    // The models in model/model.js work without the database.
    console.warn("serverOfModel:", error.message);

    return process.env.LLAMA_CPP_URL;
  }
}
