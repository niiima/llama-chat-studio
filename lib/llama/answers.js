import { streamAnswer } from "./streamAnswer.js";

/*
 * Server only. The answers being generated, by chat id. They do not
 * depend on the page: it can be reloaded or closed, and the answer is
 * still saved. They are lost only when the app itself stops.
 *
 * Global, because "next dev" loads this file again after a change.
 */
const running = (globalThis.llamaChatAnswers ??= new Map());

export const answeringChatIds = () => [...running.keys()];

export const findAnswer = (chatId) => running.get(chatId);

/*
 * Reserves the chat for one answer, or returns null when it has one
 * already. Follow with generate() or release().
 *
 * job:
 *   { type: "answer" }                 answer the last message
 *   { type: "regenerate", messageId }  replace an answer
 *   { type: "edit", messageId, content, files }
 */
export function reserveAnswer(chatId, job) {
  if (running.has(chatId)) return null;

  const answer = {
    chatId,
    job,
    controller: new AbortController(),
    // An edited message is saved when its answer starts.
    isEditUnsaved: job.type === "edit",
    reasoning: "",
    content: "",
    watchers: new Set(),
  };

  running.set(chatId, answer);

  return answer;
}

export function release(answer) {
  if (running.get(answer.chatId) === answer) running.delete(answer.chatId);
}

export function stopAnswer(chatId) {
  const answer = running.get(chatId);

  answer?.controller.abort();

  return Boolean(answer);
}

function emit(answer, event) {
  answer.watchers.forEach((watcher) => watcher(event));
}

/*
 * Calls watcher with a "start" event that holds the answer so far, then
 * with every new event. Returns a function that ends it.
 */
export function watchAnswer(answer, watcher) {
  const { job, isEditUnsaved, reasoning, content } = answer;

  watcher({
    type: "start",
    job: isEditUnsaved || job.type === "regenerate" ? job : { type: "answer" },
    reasoning,
    content,
  });

  answer.watchers.add(watcher);

  return () => answer.watchers.delete(watcher);
}

/*
 * Runs a reserved answer until it is saved. Never throws.
 *
 * save(message): stores a message and returns { message, chat }.
 *
 * Regenerate and edit replace saved messages only once there is
 * something to replace them with. A model server that is down must not
 * cost the user their conversation.
 *
 * Events: "reasoning" and "content" with the new text, "saved" with what
 * save returned, and at the end "done". That has a notice when there is
 * no complete answer: { text, canRetry, isEditSaved }.
 */
export async function generate(
  answer,
  { payload, serverUrl, engine, save, stream = streamAnswer }
) {
  const { job, controller } = answer;
  const { signal } = controller;
  const isRegenerate = job.type === "regenerate";

  let failure = null;
  let reason = null;

  const saveAndTell = async (message) => {
    const saved = await save(message);

    emit(answer, { type: "saved", replaceFrom: message.replaceFrom, ...saved });
  };

  try {
    for await (const event of stream(payload, signal, serverUrl)) {
      if (event.type === "end") {
        reason = event.reason;
        break;
      }

      if (answer.isEditUnsaved) {
        await saveAndTell({
          role: "user",
          content: job.content,
          files: job.files,
          replaceFrom: job.messageId,
        });

        answer.isEditUnsaved = false;
      }

      answer[event.type] += event.content;
      emit(answer, event);
    }
  } catch (error) {
    if (!signal.aborted) {
      console.error("generate:", error);
      failure = error;
    }
  }

  const { reasoning, content, isEditUnsaved } = answer;

  // A broken answer must not replace a complete one.
  const keep = content.trim() && !(failure && isRegenerate);
  let isSaved = false;

  if (keep) {
    try {
      await saveAndTell({
        role: "assistant",
        content,
        reasoning,
        engine,
        cutOff: failure ? "error" : reason === "length" ? "length" : null,
        replaceFrom: isRegenerate ? job.messageId : undefined,
      });

      isSaved = true;
    } catch (error) {
      console.error("generate:", error);
      failure = error;
    }
  }

  let text = null;

  if (failure) {
    text = `The answer could not be completed. ${failure.message}`;
  } else if (!keep && signal.aborted) {
    text = isEditUnsaved
      ? "Stopped before the answer started. Your edit was not saved."
      : "Stopped before the answer started.";
  } else if (!keep) {
    text = reasoning
      ? "The model used all its tokens for thinking and wrote no answer. Raise the response length or turn thinking off."
      : "The model returned an empty answer.";
  }

  // First, so that a new question can be asked on "done".
  release(answer);

  emit(answer, {
    type: "done",
    notice: text && {
      text,
      // A partial answer is saved: continue with Regenerate.
      canRetry: !isSaved,
      isEditSaved: job.type === "edit" && !isEditUnsaved,
    },
  });
}
