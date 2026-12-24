import { fetchModels, serverUrl } from "../../../lib/llama/server.js";

// { address } → { url, models }: what the server at that address has.
export default async function handler(req, res) {
  // POST, so that another website cannot make the app call an address.
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  const url = serverUrl(req.body?.address || process.env.LLAMA_CPP_URL);

  if (!url) {
    return res.status(400).json({
      success: false,
      message: "This is not a server address.",
    });
  }

  try {
    return res
      .status(200)
      .json({ success: true, url, models: await fetchModels(url) });
  } catch (error) {
    return res.status(502).json({ success: false, message: error.message });
  }
}
