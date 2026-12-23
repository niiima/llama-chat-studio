import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import ChatContext from "../context/ChatContext";
import AIContext from "../context/AIContext";

import { buildSystemPrompt } from "../lib/chat/buildSystemPrompt";
import { readCompletion } from "../lib/chat/readCompletion";

// Drawing every token separately is slow in long answers.
const DRAW_INTERVAL = 50;

export default function useChat({
  activeEngine,
  systemPrompt,
}) {
  const {
    activeChatId,
    activeChat,
    activeProject,
    messages,
    saveMessage,
    setIsLoading,
  } = useContext(ChatContext);

  const { AIstate } = useContext(AIContext);

  /*
   * The answer being generated. It is kept apart from
   * ChatContext.messages and saved when generation ends.
   *
   *   chatId       the chat it belongs to
   *   replaceFrom  message on screen that it replaces, with
   *                everything after it
   *   userContent  edited message that is not saved yet
   *   reasoning, content
   */
  const [stream, setStream] = useState(null);

  // Why there is no (complete) answer: { chatId, text, job }
  const [notice, setNotice] = useState(null);

  // One generation at a time.
  const abortRef = useRef(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const enableThinking =
    activeChat?.settings?.enableThinking ?? true;

  // ==========================================
  // REQUEST
  // ==========================================

  const buildRequest = (history) => {
    const system = buildSystemPrompt({
      mode: AIstate.mode,
      act: AIstate.act,
      projectInstructions: activeProject?.instructions,
      systemPrompt,
    });

    return {
      model: activeEngine.key,

      messages: [
        ...(system
          ? [{ role: "system", content: system }]
          : []),
        ...history.map(({ role, content }) => ({
          role,
          content,
        })),
      ],

      temperature:
        AIstate.temperature ??
        activeEngine.temperature ??
        0.6,

      top_p:
        AIstate.top_p ?? activeEngine.top_p ?? 0.95,

      top_k:
        AIstate.top_k ?? activeEngine.top_k ?? 40,

      frequency_penalty:
        AIstate.frequency_penalty ?? 0,

      presence_penalty:
        AIstate.presence_penalty ?? 0,

      max_tokens:
        AIstate.max_response_tokens ??
        activeEngine.max_response_tokens ??
        2048,

      // Used by our API to trim old messages.
      max_context:
        AIstate.max_tokens ??
        activeEngine.maxTokens ??
        8192,

      stream: true,

      chat_template_kwargs: {
        enable_thinking: enableThinking,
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
   *   { type: "edit", messageId, content }
   *
   * Regenerate and edit replace saved messages only once there is
   * something to replace them with. A model server that is down
   * must not cost the user their conversation.
   */
  const generate = async (job, history, controller) => {
    const chatId = activeChatId;
    const engine = activeEngine.key;
    const isEdit = job.type === "edit";

    // The edited message is saved when the answer starts.
    let unsavedEdit = isEdit;

    let reasoning = "";
    let content = "";
    let failure = null;
    let drawnAt = 0;

    const draw = () =>
      setStream({
        chatId,
        replaceFrom:
          job.type === "regenerate" || unsavedEdit
            ? job.messageId
            : undefined,
        userContent: unsavedEdit
          ? job.content
          : undefined,
        reasoning,
        content,
      });

    setNotice(null);
    draw();

    try {
      const response = await fetch(
        "/api/generate-chat-completion",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(buildRequest(history)),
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
        console.error("generate:", error);
        failure = error;
      }
    }

    const stopped = controller.signal.aborted;

    draw();

    // A broken connection must not replace a complete answer.
    const keep =
      content.trim() &&
      !(failure && job.type === "regenerate");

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
      } catch (error) {
        console.error("generate:", error);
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
      setNotice({
        chatId,
        text,
        // After an edit is saved, only its answer is missing.
        job:
          isEdit && !unsavedEdit
            ? { type: "answer" }
            : job,
        // A partial answer is saved: continue with Regenerate.
        canRetry: !keep,
      });
    }

    setStream(null);
  };

  // Runs one piece of work, unless another one is running.
  const exclusively = async (work) => {
    if (abortRef.current) return false;

    if (!activeChatId || !activeEngine?.key) {
      console.error("No active chat or engine");
      return false;
    }

    const controller = new AbortController();

    abortRef.current = controller;
    setIsLoading(true);

    try {
      return await work(controller);
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  };

  // ==========================================
  // ACTIONS
  // ==========================================

  /*
   * Resolves as soon as the message is saved: true, or false when
   * it was not, so that the message box can give the text back.
   */
  const sendMessage = (text) =>
    new Promise((resolve) => {
      const content = text.trim();

      if (!content) {
        resolve(false);
        return;
      }

      exclusively(async (controller) => {
        const chatId = activeChatId;
        let saved;

        setNotice(null);

        try {
          saved = await saveMessage({
            chatId,
            role: "user",
            content,
          });
        } catch (error) {
          console.error("sendMessage:", error);

          setNotice({
            chatId,
            text: `Your message was not sent. ${error.message}`,
            canRetry: false,
          });

          return;
        }

        resolve(true);

        await generate(
          { type: "answer" },
          [...messages, saved.message],
          controller
        );
      }).finally(() => resolve(false));
    });

  const run = (job) =>
    exclusively((controller) => {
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
        });
      }

      return generate(job, history, controller);
    });

  const retry = () =>
    run(notice?.job || { type: "answer" });

  const regenerate = (messageId) =>
    run({ type: "regenerate", messageId });

  const editMessage = (messageId, content) =>
    run({
      type: "edit",
      messageId,
      content: content.trim(),
    });

  const stop = useCallback(
    () => abortRef.current?.abort(),
    []
  );

  const dismissNotice = useCallback(
    () => setNotice(null),
    []
  );

  return {
    stream,
    notice,
    sendMessage,
    editMessage,
    regenerate,
    retry,
    stop,
    dismissNotice,
  };
}
