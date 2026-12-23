import { responseError } from "../responseError";

import { MAX_FILE_SIZE } from "./fileRules";
import { shrinkImage } from "./shrinkImage";

// An SVG is a text file: canvas and llama.cpp cannot be relied on for it.
export const isImage = ({ type }) =>
  type.startsWith("image/") && type !== "image/svg+xml";

/*
 * Browser only. Turns a chosen file into what a message saves, see
 * fileRules.js. Throws an error with a message for the person.
 */
export async function readFile(file) {
  const { name } = file;

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      `${name} is larger than ${MAX_FILE_SIZE / 1024 / 1024} MB.`
    );
  }

  if (isImage(file)) {
    try {
      return { kind: "image", name, ...(await shrinkImage(file)) };
    } catch {
      throw new Error(
        `${name} can't be opened as an image. Save it as JPEG or PNG first.`
      );
    }
  }

  let response;

  try {
    response = await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
    });
  } catch {
    throw new Error(`${name} can't be read. Is the app still running?`);
  }

  if (!response.ok) {
    const { message } = await responseError(response, "It can't be read.");

    throw new Error(`${name}: ${message}`);
  }

  const { text, tokens, pages } = await response.json();

  return { kind: "text", name, text, tokens, pages };
}
