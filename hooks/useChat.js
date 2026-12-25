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

const ANSWER_API = "/api/generate-chat-completion";

const answerOf = (chatId) =>
  `${ANSWER_API}?chatId=${encodeURIComponent(chatId)}`;

/*
 * The answers. The server generates and saves them, see
 * lib/llama/answers.js, and this shows them. So an answer goes on when
 * the chat leaves the screen or the page is closed, and is picked up
 * again after a reload.
 *
 * Each chat can have one at a time. Two chats can be answered together:
 * a model server that does one at a time lets the second one wait.
 *
 * source, the first argument of the actions, is what usePane returns:
 * the chat, its messages, its model and its settings.
 */
export default function useChat() {
  const { saveMessage, showSavedMessage, refreshChat } =
    useContext(ChatContext);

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

  // For each entry in streams: { isStopped, controller }. The controller
  // ends the reading, not the answer.
  const readers = useRef(new Map());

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
  // READ AN ANSWER
  // ==========================================

  const requestStop = (chatId) =>
    fetch(answerOf(chatId), { method: "DELETE" }).catch((error) =>
      logError("stop:", error)
    );

  // Shows an answer until it is done. Returns the last event.
  const follow = async (chatId, response, reader) => {
    let stream = {};
    let drawnAt = 0;
    let savedAnswer = null;

    const draw = () => {
      drawnAt = Date.now();
      setStream(chatId, stream);
    };

    for await (const event of readCompletion(response)) {
      if (event.type === "done") {
        if (savedAnswer) showSavedMessage(chatId, savedAnswer);

        return event;
      }

      if (event.type === "start") {
        const { type, messageId, content, files } = event.job;

        stream = {
          replaceFrom: type === "answer" ? undefined : messageId,
          edited: type === "edit" ? { content, files } : undefined,
          reasoning: event.reasoning,
          content: event.content,
        };

        // Stop was pressed before the server knew this answer.
        if (reader.isStopped) requestStop(chatId);

        draw();
      } else if (event.type === "saved" && event.message.role === "user") {
        // The edited message. Its answer is still to come.
        showSavedMessage(chatId, event);

        stream = { ...stream, replaceFrom: undefined, edited: undefined };

        draw();
      } else if (event.type === "saved") {
        // "done" follows at once. Until then it would be there twice.
        savedAnswer = event;
      } else {
        stream = {
          ...stream,
          [event.type]: stream[event.type] + event.content,
        };

        if (Date.now() - drawnAt >= DRAW_INTERVAL) draw();
      }
    }
  };

  // ==========================================
  // GENERATE
  // ==========================================

  // job: see lib/llama/answers.js.
  const generate = async (source, job, history, reader) => {
    const { chatId } = source;

    setNotice(chatId, null);

    setStream(chatId, {
      replaceFrom: job.type === "answer" ? undefined : job.messageId,
      edited:
        job.type === "edit"
          ? { content: job.content, files: job.files }
          : undefined,
      reasoning: "",
      content: "",
    });

    let notice;
    let isStarted = false;

    try {
      const response = await fetch(ANSWER_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...buildRequest(source, history),
          chatId,
          job,
        }),
        signal: reader.controller.signal,
      });

      isStarted = response.ok;
      ({ notice } = await follow(chatId, response, reader));
    } catch (error) {
      if (reader.controller.signal.aborted) return;

      logError("generate:", error);

      notice = isStarted
        ? {
            text: `${error.message} Reload the page to see whether the answer was saved.`,
            canRetry: false,
          }
        : {
            text: `The answer could not be completed. ${error.message}`,
            canRetry: true,
          };
    }

    if (notice) {
      setNotice(chatId, {
        text: notice.text,
        // After an edit is saved, only its answer is missing.
        job: notice.isEditSaved ? { type: "answer" } : job,
        canRetry: notice.canRetry,
      });
    }
  };

  // Runs one piece of work for a chat, unless it already has some.
  const exclusively = async (chatId, work) => {
    if (readers.current.has(chatId)) return false;

    const reader = {
      isStopped: false,
      controller: new AbortController(),
    };

    readers.current.set(chatId, reader);
    setStream(chatId, null);

    try {
      return await work(reader);
    } finally {
      if (readers.current.get(chatId) === reader) {
        readers.current.delete(chatId);

        setStreams(({ [chatId]: done, ...others }) => others);
      }
    }
  };

  // Shows an answer that was already being generated.
  const resume = (chatId) =>
    exclusively(chatId, async (reader) => {
      const { signal } = reader.controller;

      try {
        const response = await fetch(answerOf(chatId), { signal });

        // 404: it was finished meanwhile.
        if (response.status !== 404) {
          const { notice } = await follow(chatId, response, reader);

          if (notice) {
            setNotice(chatId, {
              text: notice.text,
              canRetry: false,
            });
          }
        }

        // The chat may have been loaded before the answer was saved.
        await refreshChat(chatId);
      } catch (error) {
        if (!signal.aborted) logError("resume:", error);
      }
    });

  // After a reload.
  useEffect(() => {
    const running = readers.current;
    let isCurrent = true;

    fetch(ANSWER_API)
      .then((response) => response.json())
      .then(({ chatIds = [] }) => {
        if (isCurrent) chatIds.forEach(resume);
      })
      // Loading the chats shows what is wrong.
      .catch(() => {});

    return () => {
      isCurrent = false;
      running.forEach(({ controller }) => controller.abort());
    };
  }, []);

  // ==========================================
  // ACTIONS
  // ==========================================

  const canAsk = ({ chatId, engine }) => {
    if (chatId && engine?.key) return true;

    console.error("No chat or engine");

    return false;
  };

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

      if (!canAsk(source)) {
        resolve(false);
        return;
      }

      exclusively(source.chatId, async (reader) => {
        const { chatId, messages } = source;
        let saved;

        setNotice(chatId, null);

        try {
          saved = await saveMessage({
            chatId,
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
          reader
        );
      }).finally(() => resolve(false));
    });

  const run = (source, job) =>
    canAsk(source) &&
    exclusively(source.chatId, (reader) => {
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

      return generate(source, job, history, reader);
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

  // What there is of the answer is saved.
  const stop = (chatId) => {
    const reader = readers.current.get(chatId);

    if (!reader) return;

    reader.isStopped = true;
    requestStop(chatId);
  };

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
