import { useContext, useEffect, useRef, useState } from "react";

import { AISettings } from "../model/model";

import ChatContext from "../context/ChatContext";
import { defaultsOf } from "../lib/chat/generationSettings";
import { logError } from "../lib/logError";

// A slider changes many times while it is dragged.
const SAVE_DELAY = 300;

/*
 * One of the chats on screen, with the model and the AI settings that
 * its next answer uses. paneId is "a" or "b", see ChatContext.
 */
export default function usePane(paneId) {
  const {
    panes,
    projects,
    engines,
    updateChatSettings,
    updateCurrentEngine,
  } = useContext(ChatContext);

  const { chatId, chat, messages, isLoading } = panes[paneId];

  const [engineKey, setEngineKey] = useState(null);

  // Also for a model that was removed meanwhile.
  const engine =
    engines.find((item) => item.key === engineKey) ||
    engines.find((item) => item.id === 0) ||
    engines[0];

  const [AIstate, setAIState] = useState(AISettings);

  const [systemPrompt, setSystemPrompt] = useState("");

  // ==========================================
  // LOAD THE SETTINGS OF THE CHAT
  // ==========================================

  // ChatSettingsControl does this for the numbers on its sliders.
  useEffect(() => {
    if (!chat) return;

    const settings = chat.settings || {};

    setSystemPrompt(settings.systemPrompt || "");

    setAIState((previous) => ({
      ...previous,
      mode: settings.mode ?? previous.mode,
      act: settings.act ?? previous.act,
    }));

    if (engines.some((item) => item.key === chat.currentEngine)) {
      setEngineKey(chat.currentEngine);
    }
  }, [chat?._id]);

  // ==========================================
  // CHANGE THEM
  // ==========================================

  const save = async (settings) => {
    try {
      await updateChatSettings(chatId, settings);
    } catch (error) {
      logError("Failed to save chat settings:", error);
    }
  };

  // Generation settings that are not saved yet: { chatId, settings, timer }.
  const unsaved = useRef(null);

  const saveGeneration = () => {
    if (!unsaved.current) return;

    const { chatId: changedChat, settings, timer } = unsaved.current;

    clearTimeout(timer);
    unsaved.current = null;

    updateChatSettings(changedChat, settings).catch((error) =>
      logError("Failed to save generation settings:", error)
    );
  };

  const changeGeneration = (settings) => {
    if (!chatId) return;

    if (unsaved.current?.chatId !== chatId) saveGeneration();

    clearTimeout(unsaved.current?.timer);

    unsaved.current = {
      chatId,
      settings: { ...unsaved.current?.settings, ...settings },
      timer: setTimeout(saveGeneration, SAVE_DELAY),
    };
  };

  // Gets a key, or an engine that was only just added. The new model
  // starts from its own defaults.
  const changeEngine = async (picked) => {
    const next =
      typeof picked === "string"
        ? engines.find((item) => item.key === picked)
        : picked;

    if (!next) return;

    const { key } = next;

    if (key === engine.key && key === chat?.currentEngine) return;

    if (unsaved.current?.chatId === chatId) {
      clearTimeout(unsaved.current.timer);
      unsaved.current = null;
    }

    setEngineKey(key);

    try {
      await updateCurrentEngine(chatId, key, defaultsOf(next));
    } catch (error) {
      logError("Failed to update current engine:", error);
    }
  };

  const changeMode = (mode) => {
    setAIState((previous) => ({ ...previous, mode }));
    save({ mode });
  };

  const changeAct = (act) => {
    setAIState((previous) => ({ ...previous, act }));
    save({ act });
  };

  return {
    paneId,

    chatId,
    chat,
    messages,
    isLoading,

    project:
      projects.find((item) => item._id === chat?.projectId) ||
      null,

    engine,
    changeEngine,

    AIstate,
    setAIState,
    changeGeneration,
    changeMode,
    changeAct,

    systemPrompt,
    setSystemPrompt,
    saveSystemPrompt: () => save({ systemPrompt }),

    enableThinking: chat?.settings?.enableThinking ?? true,
    showReasoning: chat?.settings?.showReasoning ?? true,
    changeThinking: (value) => save({ enableThinking: value }),
    changeShowReasoning: (value) =>
      save({ showReasoning: value }),
  };
}
