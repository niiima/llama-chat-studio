import assert from "node:assert/strict";
import { test } from "node:test";

import { extractText } from "../lib/files/extractText.js";
import { MAX_FILES, MAX_TEXT_LENGTH, readFiles } from "../lib/files/fileRules.js";
import { pageText } from "../lib/files/pdfLines.js";
import { canSeeImages } from "../lib/llama/vision.js";

const image = {
  kind: "image",
  name: "a.png",
  data: "data:image/png;base64,AAAA",
  tokens: 10,
};

const note = { kind: "text", name: "a.txt", text: "hi", tokens: 1 };

test("good files pass, without fields that do not belong", () => {
  assert.deepEqual(readFiles(undefined), { files: [] });

  assert.deepEqual(readFiles([{ ...image, extra: 1 }, note]), {
    files: [image, { ...note, pages: null }],
  });
});

test("bad files are refused", () => {
  const bad = [
    "text",
    [null],
    [{ ...note, name: " " }],
    [{ ...note, tokens: -1 }],
    [{ ...note, text: " " }],
    [{ ...note, text: "x".repeat(MAX_TEXT_LENGTH + 201) }],
    [{ ...image, data: "https://example.com/a.png" }],
    [{ ...image, data: "data:image/svg+xml;base64,AAAA" }],
    Array(MAX_FILES + 1).fill(note),
  ];

  for (const files of bad) assert.ok(readFiles(files).problem);
});

test("text files are read in UTF-8 and UTF-16", async () => {
  const utf8 = await extractText(Buffer.from("سلام"));
  assert.equal(utf8.text, "سلام");
  assert.ok(utf8.tokens > 0);
  assert.equal(utf8.pages, null);

  const utf16 = Buffer.concat([
    Buffer.from([0xff, 0xfe]),
    Buffer.from("hello", "utf16le"),
  ]);
  assert.equal((await extractText(utf16)).text, "hello");
});

test("empty and binary files have a problem", async () => {
  assert.match((await extractText(Buffer.from(" \n"))).problem, /empty/);

  const zip = Buffer.from([0x50, 0x4b, 3, 4, 0, 0xff]);
  assert.match((await extractText(zip)).problem, /Only images, PDFs/);
});

test("a text that is far too long is cut", async () => {
  const { text } = await extractText(
    Buffer.from("word ".repeat(MAX_TEXT_LENGTH / 4))
  );

  assert.ok(text.length < MAX_TEXT_LENGTH + 200);
  assert.match(text, /The rest of this file was left out/);
});

// A PDF with one page and one drawing instruction.
function pdfOf(content) {
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>",
    `<</Length ${content.length}>>stream\n${content}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];

  let pdf = "%PDF-1.4\n";

  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });

  const start = pdf.length;

  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.join("")}`;
  pdf += `trailer<</Size 6/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;

  return Buffer.from(pdf, "latin1");
}

test("the text of a PDF is read", async () => {
  const { text, pages } = await extractText(
    pdfOf("BT /F 12 Tf 10 50 Td (Hello PDF) Tj ET")
  );

  assert.equal(text, "Hello PDF");
  assert.equal(pages, 1);
});

test("scanned and damaged PDFs have a problem", async () => {
  assert.match(
    (await extractText(pdfOf("0 0 10 10 re f"))).problem,
    /may be a scan/
  );

  assert.match(
    (await extractText(Buffer.from("%PDF-1.4 junk"))).problem,
    /damaged/
  );
});

// Parts of a line in a PDF, each with its place from the left.
const parts = (...list) =>
  list.map(([str, x]) => ({ str, transform: [1, 0, 0, 1, x, 0] }));

test("a Persian line that was saved as drawn is turned around", () => {
  assert.equal(
    pageText(parts(["دنیا", 0], [" ", 20], ["سلام", 30])),
    "سلام دنیا"
  );

  // Numbers and Latin words keep their own order.
  assert.equal(
    pageText(
      parts(["است", 0], [" ", 10], ["Next", 20], [" ", 30], ["16", 40], [" ", 50], ["نسخه", 60])
    ),
    "نسخه Next 16 است"
  );
});

test("lines that are in reading order stay", () => {
  assert.equal(
    pageText(parts(["سلام", 30], [" ", 20], ["دنیا", 0])),
    "سلام دنیا"
  );

  const [first, second] = parts(["one", 0], ["two", 0]);

  assert.equal(pageText([{ ...first, hasEOL: true }, second]), "one\ntwo");
});

test("only the server knows which models see images", () => {
  const vision = { big: true, small: false };

  assert.equal(canSeeImages(vision, "big"), true);
  assert.equal(canSeeImages(vision, "small"), false);
  assert.equal(canSeeImages(vision, "other"), null);
  assert.equal(canSeeImages({}, "big"), null);

  // A server with one model uses it for every request.
  assert.equal(canSeeImages({ only: true }, "other"), true);
});
