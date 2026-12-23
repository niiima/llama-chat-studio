const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const RTL_LETTER = /(?=\p{L})[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/gu;
const LTR_LETTER = /\p{Script=Latin}/gu;

const isRtl = ({ str }) => /\p{L}/u.test(str) && RTL.test(str);
const isLtr = ({ str }) => !isRtl({ str }) && /[\p{L}\p{N}]/u.test(str);

const count = (line, pattern) =>
  line.reduce(
    (total, { str }) => total + (str.match(pattern)?.length || 0),
    0
  );

// Turns around every run of parts that isPart accepts. What stands
// between two of them, such as a space, belongs to the run.
function turnRuns(line, isPart, isOther) {
  const result = [...line];
  let start = -1;
  let end = -1;

  const turn = () => {
    if (start >= 0) {
      result.splice(
        start,
        end - start + 1,
        ...result.slice(start, end + 1).reverse()
      );
    }

    start = -1;
  };

  line.forEach((item, index) => {
    if (isPart(item)) {
      if (start < 0) start = index;
      end = index;
    } else if (isOther(item)) {
      turn();
    }
  });

  turn();

  return result;
}

/*
 * Browsers save the parts of a Persian or Arabic line in a PDF from
 * left to right, as they are drawn. Word saves them as they are read.
 */
function isAsDrawn(line) {
  const parts = line.filter(isRtl);
  let balance = 0;

  for (let index = 1; index < parts.length; index += 1) {
    balance += Math.sign(
      parts[index].transform[4] - parts[index - 1].transform[4]
    );
  }

  return balance > 0;
}

const MIRRORED = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«" };

// Brackets are drawn mirrored in a line that is read from the right.
const mirror = (item) =>
  isRtl(item) || isLtr(item)
    ? item
    : {
        ...item,
        str: item.str.replace(/[()[\]«»]/g, (sign) => MIRRORED[sign]),
      };

function inReadingOrder(line) {
  if (!isAsDrawn(line)) return line;

  return count(line, RTL_LETTER) >= count(line, LTR_LETTER)
    ? // The line is read from the right, but numbers and Latin are not.
      turnRuns(line.map(mirror).reverse(), isLtr, isRtl)
    : turnRuns(line, isRtl, isLtr);
}

// The text of a page, from the items that pdf.js finds in it.
export function pageText(items) {
  const lines = [[]];

  for (const item of items) {
    if (typeof item.str !== "string") continue;

    lines.at(-1).push(item);

    if (item.hasEOL) lines.push([]);
  }

  return lines
    .map((line) =>
      inReadingOrder(line)
        .map((item) => item.str)
        .join("")
    )
    .join("\n");
}
