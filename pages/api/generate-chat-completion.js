import mongoose from "mongoose";

import { addMessage } from "../../lib/chat/addMessage";
import { buildMessages } from "../../lib/chat/buildMessages";
import { readFiles } from "../../lib/files/fileRules";
import {
  answeringChatIds,
  findAnswer,
  generate,
  release,
  reserveAnswer,
  stopAnswer,
  watchAnswer,
} from "../../lib/llama/answers";
import { serverOfModel } from "../../lib/llama/serverOfModel";
import { streamFitted } from "../../lib/llama/streamFitted";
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

// Sends the answer as JSON lines. Closing the page only ends this.
function sendAnswer(res, answer) {
  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
  });

  const unwatch = watchAnswer(answer, (event) => {
    res.write(`${JSON.stringify(event)}\n`);

    if (event.type === "done") res.end();
  });

  res.on("close", unwatch);
}

// What generate() needs to ask the model server, or { problem }.
async function readRequest(body) {
  const { chatId, job, messages, max_context, ...rest } = body;

  const serverUrl = await serverOfModel(body.model);

  const seesImages = messages.some(hasImages)
    ? canSeeImages(await loadVision(serverUrl), body.model) !== false
    : true;

  // Older images are only mentioned to a model that cannot see them.
  if (!seesImages && hasImages(messages.at(-1))) {
    return {
      problem: `${body.model} can't see images. Choose another model, then try again.`,
    };
  }

  return {
    serverUrl,
    stream: streamFitted,
    payload: {
      maxContext: max_context ?? undefined,
      messagesFor: (maxContext) =>
        buildMessages({
          messages,
          maxContext,
          maxReply: body.max_tokens,
          seesImages,
        }),
      payload: {
        ...rest,
        stream: true,
        chat_template_kwargs: { ...(body.chat_template_kwargs || {}) },
      },
    },
  };
}

// Only what the job needs, or { problem }.
function readJob(job) {
  const { type, messageId } = job || {};

  if (type === "answer") return { job: { type } };

  if (!["regenerate", "edit"].includes(type) || typeof messageId !== "string") {
    return { problem: "This is not a job for an answer" };
  }

  if (type === "regenerate") return { job: { type, messageId } };

  const { files, problem } = readFiles(job.files);
  const content = String(job.content ?? "");

  if (problem) return { problem };
  if (!content && !files.length) return { problem: "The message is empty" };

  return { job: { type, messageId, content, files } };
}

async function start(req, res) {
  const { chatId, messages, model } = req.body || {};
  const { job, problem } = readJob(req.body?.job);

  if (
    !Array.isArray(messages) ||
    !mongoose.isObjectIdOrHexString(chatId) ||
    !job ||
    !model
  ) {
    return res.status(400).json({
      success: false,
      error: problem || "chatId, job, model and messages are required",
    });
  }

  // Before anything else, so that Stop finds it.
  const answer = reserveAnswer(chatId, job);

  if (!answer) {
    return res.status(409).json({
      success: false,
      error: "This chat is already being answered.",
    });
  }

  let request;

  try {
    request = await readRequest(req.body);
  } catch (error) {
    release(answer);
    throw error;
  }

  if (request.problem) {
    release(answer);

    return res.status(400).json({ success: false, error: request.problem });
  }

  sendAnswer(res, answer);

  await generate(answer, {
    ...request,
    engine: model,
    save: async (message) => {
      const { problem, ...saved } = await addMessage(chatId, message);

      if (problem) throw new Error(problem);

      return saved;
    },
  });
}

/*
 * POST             starts an answer and streams it
 * GET              { chatIds } of the chats being answered
 * GET ?chatId=     streams an answer from its beginning
 * DELETE ?chatId=  stops an answer. What there is of it is saved
 */
export default async function handler(req, res) {
  const { chatId } = req.query;

  try {
    if (req.method === "POST") return await start(req, res);

    if (req.method === "GET" && !chatId) {
      return res
        .status(200)
        .json({ success: true, chatIds: answeringChatIds() });
    }

    if (req.method === "GET") {
      const answer = findAnswer(chatId);

      return answer
        ? sendAnswer(res, answer)
        : res.status(404).json({
            success: false,
            error: "This chat is not being answered.",
          });
    }

    if (req.method === "DELETE") {
      return res
        .status(200)
        .json({ success: true, stopped: stopAnswer(chatId) });
    }

    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  } catch (error) {
    console.error("generate-chat-completion:", error);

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
