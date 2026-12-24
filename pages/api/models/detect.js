import {
  fetchModels,
  isModelName,
  MODEL_NAME_PROBLEM,
  serverUrl,
} from "../../../lib/llama/server.js";
import { defaultServer } from "../../../lib/llama/serverOfModel.js";

// { address } → { url, models }: what the server at that address has.
export default async function handler(req, res) {
  // POST, so that another website cannot make the app call an address.
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  const address = String(req.body?.address ?? "").trim();

  try {
    const url = serverUrl(address || (await defaultServer()));

    if (!url) {
      return res.status(400).json({
        success: false,
        message: isModelName(address)
          ? MODEL_NAME_PROBLEM
          : "This is not a server address.",
      });
    }

    return res
      .status(200)
      .json({ success: true, url, models: await fetchModels(url) });
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message });
  }
}
