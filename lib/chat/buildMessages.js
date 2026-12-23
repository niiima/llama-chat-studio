import { roomForMessages } from "./contextSize.js";
import { countFileTokens, countTokens } from "./countTokens.js";

// Role markers that the chat template adds around each message.
const TOKENS_PER_MESSAGE = 8;

// The lines around the text of a file, or in place of an image.
const TOKENS_PER_FILE = 40;

// With less room than this, an old message with files is dropped.
const MIN_FILE_TOKENS = 300;

const sum = (numbers) => numbers.reduce((total, item) => total + item, 0);

// A quote or a line break in a name must not end the opening line early.
const nameOf = (file) => file.name.replace(/["\r\n]+/g, " ");

function textOf(file, share) {
  const text =
    share < 1
      ? `${file.text.slice(0, Math.floor(file.text.length * share))}\n[The rest of this file is left out, because it does not fit.]`
      : file.text;

  return `<file name="${nameOf(file)}">\n${text}\n</file>`;
}

/*
 * A saved message in the form that llama.cpp takes. share is the part
 * of its text files that fits, from 0 to 1.
 */
function toModelMessage({ role, content, files = [] }, seesImages, share) {
  const images = files.filter((file) => file.kind === "image");

  const text = [
    ...files
      .filter((file) => file.kind === "text")
      .map((file) => textOf(file, share)),
    ...(seesImages
      ? []
      : images.map(
          (file) => `[Image "${nameOf(file)}", which you cannot see.]`
        )),
    content,
  ]
    .filter(Boolean)
    .join("\n\n");

  if (!seesImages || !images.length) return { role, content: text };

  return {
    role,
    content: [
      ...images.map((file) => ({
        type: "image_url",
        image_url: { url: file.data },
      })),
      ...(text ? [{ type: "text", text }] : []),
    ],
  };
}

/*
 * Drop the oldest messages so that the conversation and the reply
 * fit in the model's context.
 *
 * System messages and the newest message are always kept. Of a message
 * with text files that are too long, the beginning of the files is kept.
 *
 * Messages are { role, content, files }, see lib/files/fileRules.js.
 */
export function buildMessages({
  messages,
  maxContext,
  maxReply,
  seesImages = true,
}) {
  const system = messages.filter(
    (message) => message.role === "system"
  );

  const history = messages.filter(
    (message) =>
      message.role !== "system" &&
      (message.content || message.files?.length)
  );

  let available =
    roomForMessages({ maxContext, maxReply }) -
    sum(
      system.map(
        ({ content }) => countTokens(content) + TOKENS_PER_MESSAGE
      )
    );

  const kept = [];

  for (let index = history.length - 1; index >= 0; index -= 1) {
    const message = history[index];
    const { content = "", files = [] } = message;
    const isNewest = index === history.length - 1;

    const fixed =
      countTokens(content) +
      TOKENS_PER_MESSAGE +
      files.length * TOKENS_PER_FILE +
      sum(
        files
          .filter((file) => file.kind === "image" && seesImages)
          .map((file) => file.tokens)
      );

    const inFiles = sum(
      files
        .filter((file) => file.kind === "text")
        .map((file) => file.tokens ?? countFileTokens(file.text))
    );

    const room = Math.max(0, available - fixed);
    const fits = fixed + inFiles <= available;

    if (
      !fits &&
      !isNewest &&
      (!inFiles || room < MIN_FILE_TOKENS)
    ) {
      break;
    }

    // Tokens are not spread evenly over a text, so cut a bit more.
    const share = fits || !inFiles ? 1 : (room / inFiles) * 0.95;

    kept.unshift(toModelMessage(message, seesImages, share));
    available -= fixed + Math.min(inFiles, room);
  }

  // Some chat templates (Gemma) reject a conversation that starts
  // with an assistant message.
  while (kept.length > 1 && kept[0].role === "assistant") {
    kept.shift();
  }

  return [
    ...system.map(({ role, content }) => ({ role, content })),
    ...kept,
  ];
}
