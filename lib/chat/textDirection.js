const RTL_WORDS =
  /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC][\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC\u200C\u200D]*/g;

const LTR_WORDS = /[A-Za-z\u00C0-\u024F]+/g;

const RTL_LETTER = /[\u05D0-\u05EA\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF]/;

const CODE = /```[\s\S]*?(?:```|$)|`[^`\n]*`/g;

/*
 * Direction of a piece of text, by counting words.
 *
 * Persian text often starts with, or contains many, English terms
 * ("React ..."), so the first letter is not a reliable sign. An
 * English text that only quotes a Persian word stays left-to-right.
 *
 * Returns null when there are no letters to judge by.
 */
export function getDirection(text) {
  const prose = (text || "").replace(CODE, " ");

  const rtl = (prose.match(RTL_WORDS) || []).filter((word) =>
    RTL_LETTER.test(word)
  ).length;

  const ltr = (prose.match(LTR_WORDS) || []).length;

  if (!rtl && !ltr) return null;

  return rtl * 2 >= ltr && rtl > 0 ? "rtl" : "ltr";
}

// Text of a Markdown node, without the code inside it.
function proseOf(node) {
  if (node.type === "text") return node.value;
  if (node.tagName === "code") return " ";

  return (node.children || []).map(proseOf).join(" ");
}

function keepCodeLeftToRight(node) {
  if (node.tagName === "pre" || node.tagName === "code") {
    node.properties = { ...node.properties, dir: "ltr" };
    return;
  }

  (node.children || []).forEach(keepCodeLeftToRight);
}

/*
 * rehype plugin: gives each top-level Markdown block (paragraph,
 * list, table...) its own direction, so that one answer can mix
 * Persian and English.
 */
export function rehypeTextDirection() {
  return (tree) => {
    for (const block of tree.children) {
      if (block.type !== "element") continue;

      const dir = getDirection(proseOf(block));

      if (dir) {
        block.properties = { ...block.properties, dir };
      }
    }

    keepCodeLeftToRight(tree);
  };
}
