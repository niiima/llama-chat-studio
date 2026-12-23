// Letters that look the same in Persian and Arabic, but are not.
const SAME = [
  ["ی", "ي", "ى"],
  ["ک", "ك"],
];

// Between Persian words, a space or a zero-width non-joiner.
const GAP = "[\\s\u200c]";

/*
 * The source of a regular expression that finds the text as typed,
 * for JavaScript and for MongoDB. Use it with the flag "i".
 */
export function searchPattern(text) {
  return text
    .trim()
    .split(/[\s\u200c]+/)
    .filter(Boolean)
    .map((word) =>
      [...word]
        .map((letter) => {
          const same = SAME.find((letters) => letters.includes(letter));

          return same
            ? `[${same.join("")}]`
            : letter.replace(/[\\^$.*+?()[\]{}|]/, "\\$&");
        })
        .join("")
    )
    .join(`${GAP}+`);
}

const BEFORE = 30;
const AFTER = 90;

const oneLine = (text) => text.replace(/\s+/g, " ");

// The first match with some text around it, or null.
export function findSnippet(content, pattern) {
  const match = new RegExp(pattern, "iu").exec(content);
  if (!match) return null;

  const start = match.index;
  const end = start + match[0].length;

  // By letter, so that no emoji is cut in half.
  const before = [...content.slice(Math.max(0, start - 2 * BEFORE), start)];
  const after = [...content.slice(end, end + 2 * AFTER)];

  const isCut = before.length > BEFORE || start > 2 * BEFORE;

  return {
    before: (isCut ? "…" : "") + oneLine(before.slice(-BEFORE).join("")),
    match: oneLine(match[0]),
    after: oneLine(after.slice(0, AFTER).join("")),
  };
}
