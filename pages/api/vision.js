import { serverOfModel } from "../../lib/llama/serverOfModel.js";
import { loadVision } from "../../lib/llama/vision.js";

// ?model= → { vision: { [model id]: whether it can see images } },
// of the server that has this model.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  return res.status(200).json({
    success: true,
    vision: await loadVision(await serverOfModel(req.query.model)),
  });
}
