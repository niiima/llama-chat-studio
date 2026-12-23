import { OpenAIChatStream } from "./OpenAIChatStream";
import { buildMessages } from "../../lib/chat/buildMessages";
import { canSeeImages, loadVision } from "../../lib/llama/vision";

const hasImages = (message) =>
  Boolean(message?.files?.some((file) => file.kind === "image"));

export const config = {
  runtime: "edge",
};

const handler = async (req) => {
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({
        success: false,
        error: "Method not allowed",
      }),
      {
        status: 405,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  }

  try {
    const body = await req.json();

    if (!body) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "No body provided",
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { messages, max_context, ...rest } = body;

    const seesImages = messages.some(hasImages)
      ? canSeeImages(await loadVision(), body.model) !== false
      : true;

    // Older images are only mentioned to a model that cannot see them.
    if (!seesImages && hasImages(messages.at(-1))) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `${body.model} can't see images. Choose another model, then try again.`,
        }),
        {
          status: 400,
          headers: {
            "Content-Type": "application/json",
          },
        }
      );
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
      req.signal
    );

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    // Stopped by the user before the answer started.
    if (req.signal?.aborted) {
      return new Response(null, { status: 499 });
    }

    console.error(
      "generate-chat-completion:",
      error
    );

    return new Response(
      JSON.stringify({
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate completion",
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );
  }
};

export default handler;