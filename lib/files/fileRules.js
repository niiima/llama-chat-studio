// Limits for the files in a message, used in the browser and by the API.
export const MAX_FILES = 10;

// Before an image is shrunk or a PDF is read.
export const MAX_FILE_SIZE = 50 * 1024 * 1024;

// Far more text than the models can read at once.
export const MAX_TEXT_LENGTH = 400_000;

const IMAGE_DATA = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/;

const isCount = (value) => Number.isInteger(value) && value >= 0;

/*
 * A file in a message is saved in one of two forms:
 *
 *   { kind: "image", name, data, tokens }         data: a data URL
 *   { kind: "text", name, text, tokens, pages }   pages: only of a PDF
 *
 * tokens is an estimate of the room it takes in the model's context.
 *
 * Checks the files in a request body. Returns { files } or { problem }.
 */
export function readFiles(value) {
  if (value === undefined || value === null) return { files: [] };

  if (!Array.isArray(value)) return { problem: "Files must be a list" };

  if (value.length > MAX_FILES) {
    return { problem: `A message can have up to ${MAX_FILES} files` };
  }

  const files = [];

  for (const file of value) {
    const { kind, name, data, text, tokens, pages } = file || {};

    if (typeof name !== "string" || !name.trim() || !isCount(tokens)) {
      return { problem: "A file has no name or size" };
    }

    const common = { kind, name: name.trim().slice(0, 200), tokens };

    if (kind === "image" && IMAGE_DATA.test(data)) {
      files.push({ ...common, data });
    } else if (
      kind === "text" &&
      typeof text === "string" &&
      text.trim() &&
      // Room for the note that extractText adds.
      text.length <= MAX_TEXT_LENGTH + 200
    ) {
      files.push({ ...common, text, pages: isCount(pages) ? pages : null });
    } else {
      return { problem: `${name} is not an image or text` };
    }
  }

  return { files };
}
