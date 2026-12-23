import { getDocumentProxy } from "unpdf";

import { countFileTokens } from "../chat/countTokens.js";
import { MAX_TEXT_LENGTH } from "./fileRules.js";
import { pageText } from "./pdfLines.js";

const CUT_NOTE = "\n\n[The rest of this file was left out.]";

const isPdf = (bytes) =>
  bytes.subarray(0, 1024).includes(Buffer.from("%PDF-"));

// Some PDFs keep Arabic and Persian letters in their drawn forms.
const plainLetters = (text) =>
  text.replace(/[\uFB50-\uFDFF\uFE70-\uFEFC]+/g, (letters) =>
    letters.normalize("NFKC")
  );

async function readPdf(bytes) {
  let pdf;

  try {
    pdf = await getDocumentProxy(new Uint8Array(bytes));
  } catch (error) {
    return {
      problem:
        error?.name === "PasswordException"
          ? "This PDF needs a password. Save a copy without one first."
          : "This PDF is damaged or can't be read.",
    };
  }

  try {
    const pages = pdf.numPages;
    let text = "";

    // Page by page, because a long book does not fit anyway.
    for (let number = 1; number <= pages; number += 1) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();

      text += `${pageText(items).trim()}\n\n`;

      if (text.length > MAX_TEXT_LENGTH) break;
    }

    text = plainLetters(text).trim();

    return text
      ? { text, pages }
      : {
          problem:
            "This PDF has no text in it, so it may be a scan. Send its pages as images instead.",
        };
  } catch {
    return { problem: "This PDF is damaged or can't be read." };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

function readPlainText(bytes) {
  const isUtf16 =
    (bytes[0] === 0xff && bytes[1] === 0xfe) ||
    (bytes[0] === 0xfe && bytes[1] === 0xff);

  const encoding = !isUtf16
    ? "utf-8"
    : bytes[0] === 0xff
      ? "utf-16le"
      : "utf-16be";

  try {
    const text = new TextDecoder(encoding, { fatal: true }).decode(bytes);

    if (!text.includes("\0")) {
      return text.trim() ? { text } : { problem: "This file is empty." };
    }
  } catch {
    // Not text.
  }

  return {
    problem:
      "Only images, PDFs and text files can be sent. Save a document as PDF first.",
  };
}

/*
 * Server only. bytes: a Buffer with a PDF or a text file. Returns
 * { text, tokens, pages } or { problem }.
 */
export async function extractText(bytes) {
  const { problem, text, pages = null } = isPdf(bytes)
    ? await readPdf(bytes)
    : readPlainText(bytes);

  if (problem) return { problem };

  const kept =
    text.length > MAX_TEXT_LENGTH
      ? text.slice(0, MAX_TEXT_LENGTH) + CUT_NOTE
      : text;

  return { text: kept, tokens: countFileTokens(kept), pages };
}
