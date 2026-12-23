import {
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import ChatContext from "../context/ChatContext";

import { contextOf } from "../lib/chat/contextSize";
import { buildSystemPrompt } from "../lib/chat/buildSystemPrompt";
import { readCompletion } from "../lib/chat/readCompletion";
import { logError } from "../lib/logError";

// Drawing every token separately is slow in long answers.
const DRAW_INTERVAL = 50;

/*
 * The answers. Each chat can have one at a time, and it goes on when
 * the chat leaves the screen. Two chats can be answered together: a
 * model server that does one at a time lets the second one wait.
 *
 * source, the first argument of the actions, is what usePane returns:
 * the chat, its messages, its model and its settings.
 */
export default function useChat() {
  const { saveMessage } = useContext(ChatContext);

  /*
   * The answers being generated, by chat id and oldest first. They are
   * kept apart from the saved messages until generation ends. An entry
   * is null until the user's own message is saved, then:
   *
   *   replaceFrom  message on screen that it replaces, with
   *                everything after it
   *   edited       { content, files }, not saved yet
   *   reasoning, content
   */
  const [streams, setStreams] = useState({});

  // Why there is no (complete) answer, by chat id: { text, job }
  const [notices, setNotices] = useState({});

  // One AbortController for each entry in streams.
  const controllers = useRef(new Map());

  useEffect(() => {
    const running = controllers.current;

    return () =>
      running.forEach((controller) => controller.abort());
  }, []);

  const setStream = (chatId, stream) =>
    setStreams((previous) => ({
      ...previous,
      [chatId]: stream,
    }));

  const setNotice = (chatId, notice) =>
    setNotices((previous) => ({
      ...previous,
      [chatId]: notice,
    }));

  // ==========================================
  // REQUEST
  // ==========================================

  const buildRequest = (source, history) => {
    const { engine, AIstate } = source;
    const { maxContext, maxReply } = contextOf(source);

    const system = buildSystemPrompt({
      mode: AIstate.mode,
      act: AIstate.act,
      projectInstructions: source.project?.instructions,
      systemPrompt: source.systemPrompt,
    });

    return {
      model: engine.key,

      messages: [
        ...(system
          ? [{ role: "system", content: system }]
          : []),
        ...history.map(({ role, content, files }) => ({
          role,
          content,
          files,
        })),
      ],

      temperature:
        AIstate.temperature ??
        engine.temperature ??
        0.6,

      top_p:
        AIstate.top_p ?? engine.top_p ?? 0.95,

      top_k:
        AIstate.top_k ?? engine.top_k ?? 40,

      frequency_penalty:
        AIstate.frequency_penalty ?? 0,

      presence_penalty:
        AIstate.presence_penalty ?? 0,

      max_tokens: maxReply,

      // Used by our API to trim old messages.
      max_context: maxContext,

      stream: true,

      chat_template_kwargs: {
        enable_thinking: source.enableThinking,
      },
    };
  };

  // ==========================================
  // GENERATE
  // ==========================================

  /*
   * job:
   *   { type: "answer" }                 answer the last message
   *   { type: "regenerate", messageId }  replace an answer
   *   { type: "edit", messageId, content, files }
   *
   * Regenerate and edit replace saved messages only once there is
   * something to replace them with. A model server that is down
   * must not cost the user their conversation.
   */
  const generate = async (
    source,
    job,
    history,
    controller
  ) => {
    const { chatId } = source;
    const engine = source.engine.key;
    const isEdit = job.type === "edit";

    // The edited message is saved when the answer starts.
    let unsavedEdit = isEdit;

    let reasoning = "";
    let content = "";
    let failure = null;
    let drawnAt = 0;

    const draw = () =>
      setStream(chatId, {
        replaceFrom:
          job.type === "regenerate" || unsavedEdit
            ? job.messageId
            : undefined,
        edited: unsavedEdit
          ? { content: job.content, files: job.files }
          : undefined,
        reasoning,
        content,
      });

    setNotice(chatId, null);
    draw();

    try {
      const response = await fetch(
        "/api/generate-chat-completion",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(buildRequest(source, history)),
          signal: controller.signal,
        }
      );

      for await (const event of readCompletion(response)) {
        if (unsavedEdit) {
          await saveMessage({
            chatId,
            replaceFrom: job.messageId,
            role: "user",
            content: job.content,
            files: job.files,
          });

          unsavedEdit = false;
        }

        if (event.type === "reasoning") {
          reasoning += event.content;
        } else {
          content += event.content;
        }

        if (Date.now() - drawnAt >= DRAW_INTERVAL) {
          drawnAt = Date.now();
          draw();
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        logError("generate:", error);
        failure = error;
      }
    }

    const stopped = controller.signal.aborted;

    draw();

    // A broken connection must not replace a complete answer.
    const keep =
      content.trim() &&
      !(failure && job.type === "regenerate");

    let isSaved = false;

    if (keep) {
      try {
        await saveMessage({
          chatId,
          replaceFrom:
            job.type === "regenerate"
              ? job.messageId
              : undefined,
          role: "assistant",
          content,
          reasoning,
          engine,
        });

        isSaved = true;
      } catch (error) {
        logError("generate:", error);
        failure = error;
      }
    }

    let text = null;

    if (failure) {
      text = `The answer could not be completed. ${failure.message}`;
    } else if (!keep && stopped) {
      text = unsavedEdit
        ? "Stopped before the answer started. Your edit was not saved."
        : "Stopped before the answer started.";
    } else if (!keep) {
      text = reasoning
        ? "The model used all its tokens for thinking and wrote no answer. Raise the response length or turn thinking off."
        : "The model returned an empty answer.";
    }

    if (text) {
      setNotice(chatId, {
        text,
        // After an edit is saved, only its answer is missing.
        job:
          isEdit && !unsavedEdit
            ? { type: "answer" }
            : job,
        // A partial answer is saved: continue with Regenerate.
        canRetry: !isSaved,
      });
    }
  };

  // Runs one piece of work for a chat, unless it already has some.
  const exclusively = async ({ chatId, engine }, work) => {
    if (controllers.current.has(chatId)) return false;

    if (!chatId || !engine?.key) {
      console.error("No chat or engine");
      return false;
    }

    const controller = new AbortController();

    controllers.current.set(chatId, controller);
    setStream(chatId, null);

    try {
      return await work(controller);
    } finally {
      controllers.current.delete(chatId);

      setStreams(({ [chatId]: done, ...others }) => others);
    }
  };

  // ==========================================
  // ACTIONS
  // ==========================================

  /*
   * Resolves as soon as the message is saved: true, or false when
   * it was not, so that the message box can give everything back.
   */
  const sendMessage = (source, { text, files }) =>
    new Promise((resolve) => {
      const content = text.trim();

      if (!content && !files.length) {
        resolve(false);
        return;
      }

      exclusively(source, async (controller) => {
        const { chatId, messages } = source;
        let saved;

        setNotice(chatId, null);

        try {
          saved = await saveMessage({
            chatId,
            role: "user",
            content,
            files,
          });
        } catch (error) {
          logError("sendMessage:", error);

          setNotice(chatId, {
            text: `Your message was not sent. ${error.message}`,
            canRetry: false,
          });

          return;
        }

        resolve(true);

        await generate(
          source,
          { type: "answer" },
          [...messages, saved.message],
          controller
        );
      }).finally(() => resolve(false));
    });

  const run = (source, job) =>
    exclusively(source, (controller) => {
      const { messages } = source;

      const index =
        job.type === "answer"
          ? messages.length
          : messages.findIndex(
              (message) => message._id === job.messageId
            );

      if (index === -1) return false;

      const history = messages.slice(0, index);

      if (job.type === "edit") {
        history.push({
          role: "user",
          content: job.content,
          files: job.files,
        });
      }

      return generate(source, job, history, controller);
    });

  const retry = (source) =>
    run(
      source,
      notices[source.chatId]?.job || { type: "answer" }
    );

  const regenerate = (source, messageId) =>
    run(source, { type: "regenerate", messageId });

  const editMessage = (source, messageId, { text, files }) =>
    run(source, {
      type: "edit",
      messageId,
      content: text.trim(),
      files,
    });

  const stop = (chatId) =>
    controllers.current.get(chatId)?.abort();

  const dismissNotice = (chatId) => setNotice(chatId, null);

  return {
    streams,
    notices,
    sendMessage,
    editMessage,
    regenerate,
    retry,
    stop,
    dismissNotice,
  };
}
