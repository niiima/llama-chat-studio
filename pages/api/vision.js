import { loadVision } from "../../lib/llama/vision.js";

// { vision: { [model id]: whether it can see images } }
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  return res.status(200).json({
    success: true,
    vision: await loadVision(),
  });
}
