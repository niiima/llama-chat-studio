import {
  useCallback,
  useContext,
  useState,
} from "react";

import ChatContext from "../context/ChatContext";
import AIContext from "../context/AIContext";

import { buildSystemPrompt } from "../lib/chat/buildSystemPrompt";

export default function useChat({
  activeEngine,
  systemPrompt,
}) {
  const {
    activeChatId,
    activeChat,
    messages,
    saveMessage,
    setIsLoading,
    updateChatInList,
  } = useContext(ChatContext);

  const { AIstate } = useContext(AIContext);

  /*
   * Temporary streaming assistant message.
   *
   * This is deliberately separate from ChatContext.messages.
   * Nothing is persisted here until generation finishes.
   */
  const [stream, setStream] = useState(null);

  const enableThinking =
    activeChat?.settings?.enableThinking ?? true; 
  // ==========================================
  // SEND MESSAGE
  // ==========================================

  const sendMessage = useCallback(
    async (content) => {
      if (!content?.trim()) return;

      if (!activeChatId) {
        console.error("No active chat");
        return;
      }

      if (!activeEngine?.key) {
        console.error("No active engine");
        return;
      }

      const userContent = content.trim();

      setIsLoading(true);

      setStream(null);

      const settings = {
        systemPrompt: buildSystemPrompt({
          mode: AIstate.mode,
          act: AIstate.act,
          systemPrompt,
        }),

        temperature:
          AIstate.temperature ??
          activeEngine.temperature ??
          0.6,

        top_p:
          AIstate.top_p ??
          activeEngine.top_p ??
          0.95,

        top_k:
          AIstate.top_k ??
          activeEngine.top_k ??
          40,

        frequency_penalty:
          AIstate.frequency_penalty ?? 0,

        presence_penalty:
          AIstate.presence_penalty ?? 0,

        max_response_tokens:
          AIstate.max_response_tokens ??
          activeEngine.max_response_tokens ??
          2048,
      };

      try {
        // ========================================
        // 1. SAVE USER MESSAGE
        // ========================================

        const userData = await saveMessage({
          role: "user",
          content: userContent,
          timestamp: new Date().toISOString(),
        });

        const savedUserMessage =
          userData?.message;

        /*
         * Build generation history from the existing
         * conversation plus the newly saved user message.
         *
         * IMPORTANT:
         *
         * We don't use the React `messages` state here
         * after saveMessage because React state updates
         * asynchronously.
         */

        const history = [
          ...(messages || []),
          savedUserMessage,
        ].filter(Boolean);

        // ========================================
        // 2. BUILD GENERATION MESSAGES
        // ========================================

        const generationMessages = [];

        if (settings.systemPrompt) {
          generationMessages.push({
            role: "system",
            content: settings.systemPrompt,
          });
        }

        generationMessages.push(
          ...history.map((message) => ({
            role: message.role,
            content: message.content,
          }))
        );

        // ========================================
        // 3. GENERATE RESPONSE
        // ========================================

        const response = await fetch(
          "/api/generate-chat-completion",
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
            },

            body: JSON.stringify({
              model: activeEngine.key,

              messages: generationMessages,

              temperature:
                settings.temperature,

              top_p: settings.top_p,

              top_k: settings.top_k,

              frequency_penalty:
                settings.frequency_penalty,

              presence_penalty:
                settings.presence_penalty,

              max_tokens:
                settings.max_response_tokens,

              // Used by our API to trim old messages.
              max_context:
                AIstate.max_tokens ??
                activeEngine.maxTokens ??
                8192,

              stream: true,

              chat_template_kwargs: {
                enable_thinking: enableThinking,
              },
            }),
          }
        );

        if (!response.ok) {
          const errorText =
            await response.text();

          throw new Error(
            errorText ||
              "Failed to generate response"
          );
        }

        if (!response.body) {
          throw new Error(
            "Response body is not available"
          );
        }

        // ========================================
        // 4. READ STREAM
        // ========================================

        const reader =
          response.body.getReader();

        const decoder =
          new TextDecoder();

        let reasoning = "";
        let answer = "";

        /*
         * Because NDJSON records can theoretically
         * be split across HTTP chunks, keep an
         * incomplete line here.
         */
        let buffer = "";

        let finished = false;

        while (!finished) {
          const {
            done,
            value,
          } = await reader.read();

          if (done) {
            break;
          }

          buffer += decoder.decode(value, {
            stream: true,
          });

          const lines =
            buffer.split("\n");

          /*
           * The final item may be incomplete.
           * Keep it for the next HTTP chunk.
           */
          buffer =
            lines.pop() || "";

          for (const line of lines) {
            if (!line.trim()) {
              continue;
            }

            let event;

            try {
              event = JSON.parse(line);
            } catch (error) {
              console.warn(
                "Failed to parse stream event:",
                line,
                error
              );

              continue;
            }

            // ------------------------------------
            // THINKING
            // ------------------------------------

            if (
              event.type === "reasoning"
            ) {
              reasoning +=
                event.content || "";

              setStream({
                reasoning,
                content: answer,
              });

              continue;
            }

            // ------------------------------------
            // FINAL ANSWER
            // ------------------------------------

            if (
              event.type === "content"
            ) {
              answer +=
                event.content || "";

              setStream({
                reasoning,
                content: answer,
              });

              continue;
            }

            // ------------------------------------
            // DONE
            // ------------------------------------

            if (
              event.type === "done"
            ) {
              finished = true;
              break;
            }
          }
        }

        /*
         * Process a final buffered record if there
         * is one.
         */
        if (buffer.trim()) {
          try {
            const event =
              JSON.parse(buffer);

            if (
              event.type === "reasoning"
            ) {
              reasoning +=
                event.content || "";
            }

            if (
              event.type === "content"
            ) {
              answer +=
                event.content || "";
            }
          } catch (error) {
            console.warn(
              "Failed to parse final stream event:",
              buffer,
              error
            );
          }
        }

        /*
         * Make sure the final streamed state is
         * visible before saving.
         */
        setStream({
          reasoning,
          content: answer,
        });

        // ========================================
        // 5. SAVE ASSISTANT MESSAGE
        // ========================================

        const assistantData =
          await saveMessage({
            role: "assistant",
            content: answer,
            reasoning,
            engine: activeEngine.key,
          });

        // ========================================
        // 6. UPDATE SIDEBAR
        // ========================================

        if (assistantData?.chat) {
          updateChatInList(
            assistantData.chat
          );
        }

        /*
         * The persisted message is now in
         * ChatContext.messages.
         *
         * Remove the temporary streaming message.
         */
        setStream(null);

        return assistantData;
      } catch (error) {
        console.error(
          "sendMessage:",
          error
        );

        setStream(null);

        throw error;
      } finally {
        setIsLoading(false);
      }
    },

  [
    activeChatId,
    activeEngine,
    systemPrompt,
    AIstate,
    messages,
    saveMessage,
    setIsLoading,
    updateChatInList,
    enableThinking,
  ]
  );

  return {
    stream,
    sendMessage,
  };
}