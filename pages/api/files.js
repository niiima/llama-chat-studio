import { extractText } from "../../lib/files/extractText.js";
import { MAX_FILE_SIZE } from "../../lib/files/fileRules.js";

export const config = {
  // The body is the file itself.
  api: { bodyParser: false },
};

async function readBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > MAX_FILE_SIZE) return null;

    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

// The text in a PDF or a text file. Nothing is saved.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed",
    });
  }

  try {
    const body = await readBody(req);

    if (!body) {
      return res.status(413).json({
        success: false,
        message: "This file is too large.",
      });
    }

    const { problem, ...file } = await extractText(body);

    if (problem) {
      return res.status(422).json({ success: false, message: problem });
    }

    return res.status(200).json({ success: true, ...file });
  } catch (error) {
    console.error("/api/files:", error);

    return res.status(500).json({
      success: false,
      message: "This file can't be read.",
    });
  }
}
