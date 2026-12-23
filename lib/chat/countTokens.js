import { encode } from "gpt-tokenizer";

/*
 * These are estimates: the local models use their own tokenizers.
 */
export function countTokens(text) {
  try {
    return encode(text).length;
  } catch {
    return Math.ceil(text.length / 4);
  }
}

/*
 * Files hold more code and numbers than messages do. Gemma needs a
 * token for each digit, where gpt-tokenizer takes three together, and
 * about a fifth more for code.
 */
export function countFileTokens(text) {
  let digits = 0;

  for (const [run] of text.matchAll(/\d{2,}/g)) {
    digits += run.length - Math.ceil(run.length / 3);
  }

  return Math.ceil((countTokens(text) + digits) * 1.2);
}
