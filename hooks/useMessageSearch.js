import { useEffect, useState } from "react";

import { responseError } from "../lib/responseError";

const DELAY = 250;

// One letter is in nearly every chat.
const MIN_LENGTH = 2;

const NONE = new Map();

/*
 * Finds chats by what their messages say. hits: for each chat id,
 * { messageId, count, snippet }. status: "idle", "searching", "done"
 * or "failed".
 */
export default function useMessageSearch(query) {
  const [result, setResult] = useState({ query: "", hits: NONE });

  const isActive = query.length >= MIN_LENGTH;

  useEffect(() => {
    if (!isActive) return undefined;

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/chats/search?q=${encodeURIComponent(query)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw await responseError(response, "Search failed");
        }

        const { results } = await response.json();

        setResult({
          query,
          hits: new Map(results.map((hit) => [hit.chatId, hit])),
        });
      } catch (error) {
        if (controller.signal.aborted) return;

        console.warn("useMessageSearch:", error.message);
        setResult({ query, hits: NONE, isFailed: true });
      }
    }, DELAY);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isActive]);

  if (!isActive) return { hits: NONE, status: "idle" };

  // Never the results of an earlier search.
  if (result.query !== query) return { hits: NONE, status: "searching" };

  return {
    hits: result.hits,
    status: result.isFailed ? "failed" : "done",
  };
}
