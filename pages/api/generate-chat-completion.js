import { OpenAIChatStream } from "./OpenAIChatStream";
import { buildMessages } from "../../lib/chat/buildMessages";
import { serverOfModel } from "../../lib/llama/serverOfModel";
import { canSeeImages, loadVision } from "../../lib/llama/vision";

const hasImages = (message) =>
  Boolean(message?.files?.some((file) => file.kind === "image"));

// Messages can carry images.
export const config = {
  api: {
    bodyParser: { sizeLimit: "100mb" },
    responseLimit: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  // Stop in the browser closes the connection.
  const stopped = new AbortController();

  res.on("close", () => {
    if (!res.writableFinished) stopped.abort();
  });

  try {
    const body = req.body;

    if (!body?.messages) {
      return res.status(400).json({
        success: false,
        error: "No body provided",
      });
    }

    const { messages, max_context, ...rest } = body;

    const serverUrl = await serverOfModel(body.model);

    const seesImages = messages.some(hasImages)
      ? canSeeImages(await loadVision(serverUrl), body.model) !== false
      : true;

    // Older images are only mentioned to a model that cannot see them.
    if (!seesImages && hasImages(messages.at(-1))) {
      return res.status(400).json({
        success: false,
        error: `${body.model} can't see images. Choose another model, then try again.`,
      });
    }

    const payload = {
      messages: buildMessages({
        messages,
        maxContext: max_context,
        maxReply: body.max_tokens,
        seesImages,
      }),
      ...rest,
      stream: true,

      chat_template_kwargs: {
        ...(body.chat_template_kwargs || {}),
      },
    };

    const stream = await OpenAIChatStream(
      payload,
      stopped.signal,
      serverUrl
    );

    res.writeHead(200, {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    });

    for await (const chunk of stream) {
      res.write(chunk);
    }

    return res.end();
  } catch (error) {
    // Stopped by the user before the answer started.
    if (stopped.signal.aborted) return res.destroy();

    console.error("generate-chat-completion:", error);

    // The answer had started: the browser must see it break off.
    if (res.headersSent) return res.destroy();

    return res.status(500).json({
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to generate completion",
    });
  }
}
