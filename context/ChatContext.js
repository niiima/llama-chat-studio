import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { toEngine } from "../lib/llama/server";
import { logError } from "../lib/logError";
import { responseError } from "../lib/responseError";
import { engines as listedEngines } from "../model/model";

const ChatContext = createContext(null);

// How long to wait before another try to reach the database.
const RETRY_DELAY = 4000;

const OPEN_CHATS_KEY = "open-chats";

const EMPTY_PANE = {
  chatId: null,
  chat: null,
  messages: [],
  isLoading: false,
};

/*
 * The chats on screen. There are two places for them, "a" and "b".
 *
 *   order    the open places, from left to right
 *   focused  the one that the sidebar and the AI settings act on
 *
 * A chat is never open in both.
 */
const INITIAL_PANES = {
  order: ["a"],
  focused: "a",
  a: EMPTY_PANE,
  b: EMPTY_PANE,
};

export const otherPane = (paneId) => (paneId === "a" ? "b" : "a");

const paneOfChat = (panes, chatId) =>
  panes.order.find((paneId) => panes[paneId].chatId === chatId);

// The two chats that were side by side before a reload.
function readOpenChats() {
  try {
    const ids = JSON.parse(localStorage.getItem(OPEN_CHATS_KEY));

    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

function saveOpenChats(ids) {
  try {
    if (ids.length > 1) {
      localStorage.setItem(OPEN_CHATS_KEY, JSON.stringify(ids));
    } else {
      localStorage.removeItem(OPEN_CHATS_KEY);
    }
  } catch {
    // Storage is blocked. The chats still open.
  }
}

async function requestProject(failure, path, method, body) {
  const response = await fetch(`/api/projects${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });

  if (!response.ok) {
    throw await failure(response, "The project was not saved");
  }

  const { project } = await response.json();

  return project;
}

export function ChatProvider({ children }) {
  const [chats, setChats] = useState([]);
  const [projects, setProjects] = useState([]);

  // The models added in the app, next to those in model/model.js.
  const [models, setModels] = useState([]);

  const engines = useMemo(
    () => [...listedEngines, ...models.map(toEngine)],
    [models]
  );

  const [panes, setPanes] = useState(INITIAL_PANES);

  // Always the newest panes, for work that finishes later.
  const panesRef = useRef(INITIAL_PANES);

  // Until the first time that the chats are here.
  const [isLoadingChats, setIsLoadingChats] = useState(true);

  /*
   * Set while the chats cannot be loaded or saved, null otherwise:
   *
   *   code     "database_unavailable", "app_unavailable" or undefined
   *   system   where MongoDB has to be started: a Node.js platform
   *            name, or "remote"
   *   message
   */
  const [connectionProblem, setConnectionProblem] = useState(null);

  // The error for a response that is not ok.
  const failure = useCallback(async (response, fallback) => {
    const error = await responseError(response, fallback);

    if (error.code === "database_unavailable") {
      setConnectionProblem(error);
    }

    return error;
  }, []);

  /*
   * Global UI preference.
   *
   * This is intentionally NOT part of ChatContext.
   * Markdown is a UI preference, not conversation data.
   */
  const [isMarkdownFormatEnabled, setIsMarkdownFormatEnabled] =
    useState(true);

  // ==========================================
  // LOAD ALL CHATS
  // ==========================================

  const loadChats = useCallback(async () => {
    try {
      /*
       * Together, so that no chat can be used before the
       * instructions of its project are here.
       */
      const [response, projectsResponse, modelsResponse] = await Promise.all([
        fetch("/api/chats"),
        fetch("/api/projects"),
        fetch("/api/models"),
      ]).catch((cause) => {
        throw Object.assign(
          new Error("The app is not answering.", { cause }),
          { code: "app_unavailable" }
        );
      });

      const failed = [response, projectsResponse, modelsResponse].find(
        ({ ok }) => !ok
      );

      if (failed) {
        throw await responseError(failed, "Failed to load chats");
      }

      const data = await response.json();
      const projectsData = await projectsResponse.json();

      setModels((await modelsResponse.json()).models || []);
      setProjects(projectsData.projects || []);
      setChats(data.chats || []);
      setIsLoadingChats(false);
      setConnectionProblem(null);

      return data.chats || [];
    } catch (error) {
      setConnectionProblem(error);
      throw error;
    }
  }, []);

  // ==========================================
  // PANES
  // ==========================================

  const updatePanes = useCallback((change) => {
    panesRef.current = change(panesRef.current);
    setPanes(panesRef.current);
  }, []);

  // Changes a chat wherever it is on screen, if it is.
  const updateOpenChat = useCallback(
    (chatId, change) =>
      updatePanes((previous) => {
        const paneId = paneOfChat(previous, chatId);

        return paneId
          ? { ...previous, [paneId]: change(previous[paneId]) }
          : previous;
      }),
    [updatePanes]
  );

  const mergeOpenChat = useCallback(
    (chatId, changes) =>
      updateOpenChat(chatId, (pane) =>
        pane.chat
          ? { ...pane, chat: { ...pane.chat, ...changes } }
          : pane
      ),
    [updateOpenChat]
  );

  const focusPane = useCallback(
    (paneId) =>
      updatePanes((previous) =>
        previous.focused === paneId ||
        !previous.order.includes(paneId)
          ? previous
          : { ...previous, focused: paneId }
      ),
    [updatePanes]
  );

  // Puts a chat, or nothing, in a pane and opens that pane.
  const fillPane = useCallback(
    (paneId, content) =>
      updatePanes((previous) => ({
        ...previous,
        order: previous.order.includes(paneId)
          ? previous.order
          : [...previous.order, paneId],
        focused: paneId,
        [paneId]: { ...EMPTY_PANE, ...content },
      })),
    [updatePanes]
  );

  // The last pane stays, so this does nothing there.
  const closePane = useCallback(
    (paneId) =>
      updatePanes((previous) =>
        previous.order.length > 1
          ? {
              ...previous,
              order: previous.order.filter((id) => id !== paneId),
              focused: otherPane(paneId),
              [paneId]: EMPTY_PANE,
            }
          : previous
      ),
    [updatePanes]
  );

  // ==========================================
  // OPEN CHAT
  // ==========================================

  const openChat = useCallback(
    async (chatId, paneId = panesRef.current.focused) => {
      if (!chatId) return;

      const openIn = paneOfChat(panesRef.current, chatId);

      if (openIn) {
        focusPane(openIn);

        const { chat, isLoading } = panesRef.current[openIn];

        // Otherwise it failed to load before.
        if (chat || isLoading) return;
      }

      const target = openIn || paneId;

      // Immediately clear the old conversation from the UI.
      fillPane(target, { chatId, isLoading: true });

      try {
        const response = await fetch(`/api/chats/${chatId}`);

        if (!response.ok) {
          throw await failure(response, "Failed to load conversation");
        }

        const { chat } = await response.json();

        // Another chat may have been opened there by now.
        updateOpenChat(chatId, () => ({
          chatId,
          chat,
          messages: chat.messages || [],
          isLoading: false,
        }));
      } catch (error) {
        updateOpenChat(chatId, (pane) => ({
          ...pane,
          isLoading: false,
        }));

        throw error;
      }
    },
    [failure, fillPane, focusPane, updateOpenChat]
  );

  /*
   * After an import. An open chat that it brought up to date has new
   * messages, with new ids.
   */
  const reloadAfterImport = useCallback(async () => {
    await loadChats();

    const { order, ...open } = panesRef.current;

    await Promise.all(
      order.map(async (paneId) => {
        const current = open[paneId].chat;

        if (!current?.source) return;

        const response = await fetch(`/api/chats/${current._id}`);

        if (!response.ok) {
          throw await failure(response, "Failed to load conversation");
        }

        const { chat } = await response.json();

        if (chat.source?.updatedAt === current.source.updatedAt) return;

        updateOpenChat(chat._id, (pane) => ({
          ...pane,
          chat,
          messages: chat.messages || [],
        }));
      })
    );
  }, [failure, loadChats, updateOpenChat]);

  // Opens a chat next to the one in use.
  const openChatBeside = useCallback(
    (chatId) => {
      const { focused, ...current } = panesRef.current;

      return openChat(
        chatId,
        current[focused].chatId ? otherPane(focused) : focused
      );
    },
    [openChat]
  );

  // ==========================================
  // CREATE CHAT
  // ==========================================

  // Shows the new chat in the pane, and opens the pane for it.
  const createChat = useCallback(
    async (paneId, engine, settings = {}, projectId = null) => {
      const currentEngine =
        typeof engine === "string"
          ? engine
          : engine?.key;

      if (!currentEngine) {
        throw new Error(
          "An engine is required to create a chat"
        );
      }

      const response = await fetch("/api/chats", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentEngine,
          settings,
          projectId,
        }),
      });

      if (!response.ok) {
        throw await failure(response, "Failed to create chat");
      }

      const data = await response.json();
      const chat = data.chat;

      // Newest conversation goes first.
      setChats((previous) => [
        chat,
        ...previous.filter(
          (item) => item._id !== chat._id
        ),
      ]);

      fillPane(paneId, { chatId: chat._id, chat });

      return chat;
    },
    [failure, fillPane]
  );

  // ==========================================
  // LEAVE CHAT
  // ==========================================

  /*
   * After a chat is deleted or archived. Its pane closes, or shows
   * another chat when it is the only pane.
   */
  const leaveChat = useCallback(
    async (chatId) => {
      const paneId = paneOfChat(panesRef.current, chatId);

      if (!paneId) return;

      if (panesRef.current.order.length > 1) {
        closePane(paneId);
        return;
      }

      const others = chats.filter(
        (chat) => chat._id !== chatId && !chat.archived
      );

      const projectId =
        panesRef.current[paneId].chat?.projectId || null;

      // Stay in the project while it has other chats.
      const next =
        others.find(
          (chat) => (chat.projectId || null) === projectId
        ) || others[0];

      if (next) {
        // The chat is gone by now, also if this fails.
        await openChat(next._id, paneId).catch(() => {});
      } else {
        fillPane(paneId, {});
      }
    },
    [chats, closePane, fillPane, openChat]
  );

  // ==========================================
  // DELETE CHAT
  // ==========================================

  const deleteChat = useCallback(
    async (chatId) => {
      if (!chatId) return;

      const response = await fetch(
        `/api/chats/${chatId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw await failure(response, "Failed to delete chat");
      }

      /*
       * Remove it from the sidebar.
       */
      setChats((previous) =>
        previous.filter(
          (chat) => chat._id !== chatId
        )
      );

      await leaveChat(chatId);

      return true;
    },
    [failure, leaveChat]
  );

  // ==========================================
  // SAVE MESSAGE
  // ==========================================

  /*
   * Shows what the API saved: { message, chat }. With replaceFrom, it
   * took the place of that message and everything after it.
   */
  const showSavedMessage = useCallback(
    (chatId, { message, chat: details, replaceFrom }) => {
      updateOpenChat(chatId, (pane) => {
        const index = replaceFrom
          ? pane.messages.findIndex(
              (item) => item._id === replaceFrom
            )
          : -1;

        const kept =
          index === -1
            ? pane.messages
            : pane.messages.slice(0, index);

        return {
          ...pane,
          messages: [
            ...kept.filter((item) => item._id !== message._id),
            message,
          ],
        };
      });

      // The title may have changed after the first user message.
      setChats((previous) =>
        previous.map((chat) =>
          chat._id === chatId ? { ...chat, ...details } : chat
        )
      );

      mergeOpenChat(chatId, details);
    },
    [updateOpenChat, mergeOpenChat]
  );

  // Loads an open chat again, after changes that the page did not see.
  const refreshChat = useCallback(
    async (chatId) => {
      if (!paneOfChat(panesRef.current, chatId)) return;

      const response = await fetch(`/api/chats/${chatId}`);

      if (!response.ok) {
        throw await failure(response, "Failed to load conversation");
      }

      const { chat } = await response.json();

      updateOpenChat(chatId, () => ({
        chatId,
        chat,
        messages: chat.messages || [],
        isLoading: false,
      }));
    },
    [failure, updateOpenChat]
  );

  /*
   * Saves a message of the user. The server saves the answers, see
   * lib/llama/answers.js.
   */
  const saveMessage = useCallback(
    async ({
      chatId,
      content,
      files,
    }) => {
      if (!chatId) {
        throw new Error("A message needs a chat");
      }

      const body = {
        role: "user",
        content,
        files,
        timestamp: new Date().toISOString(),
      };

      const response = await fetch(
        `/api/chats/${chatId}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );

      if (!response.ok) {
        throw await failure(response, "Failed to save message");
      }

      const data = await response.json();

      showSavedMessage(chatId, data);

      return data;
    },
    [failure, showSavedMessage]
  );

  // ==========================================
  // UPDATE CHAT IN SIDEBAR
  // ==========================================

  const updateChatInList = useCallback(
    (chatUpdate) => {
      if (!chatUpdate?._id) return;

      setChats((previous) =>
        previous.map((chat) =>
          chat._id === chatUpdate._id
            ? {
                ...chat,
                ...chatUpdate,
              }
            : chat
        )
      );
    },
    []
  );

  // ==========================================
  // UPDATE CHAT SETTINGS
  // ==========================================

  const updateChatSettings = useCallback(
    async (chatId, settings) => {
      if (!chatId) return;

      const response = await fetch(
        `/api/chats/${chatId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            settings,
          }),
        }
      );

      if (!response.ok) {
        throw await failure(response, "Failed to update chat settings");
      }

      const data = await response.json();

      if (data.chat) {
        mergeOpenChat(chatId, data.chat);

        updateChatInList({
          _id: data.chat._id,
          title: data.chat.title,
          currentEngine: data.chat.currentEngine,
          updatedAt: data.chat.updatedAt,
        });
      }

      return data.chat;
    },
    [failure, mergeOpenChat, updateChatInList]
  );

  // ==========================================
  // UPDATE CURRENT ENGINE
  // ==========================================

  // settings: saved together with the model.
  const updateCurrentEngine = useCallback(
    async (chatId, engine, settings) => {
      if (!chatId) return;

      const currentEngine =
        typeof engine === "string"
          ? engine
          : engine?.key;

      if (!currentEngine) {
        throw new Error("Engine is required");
      }

      const response = await fetch(
        `/api/chats/${chatId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            currentEngine,
            settings,
          }),
        }
      );

      if (!response.ok) {
        throw await failure(response, "Failed to update current engine");
      }

      const data = await response.json();

      if (data.chat) {
        mergeOpenChat(chatId, data.chat);

        updateChatInList({
          _id: data.chat._id,
          currentEngine: data.chat.currentEngine,
          updatedAt: data.chat.updatedAt,
        });
      }

      return data.chat;
    },
    [failure, mergeOpenChat, updateChatInList]
  );

  // ==========================================
  // UPDATE TITLE, PIN, PROJECT OR ARCHIVE
  // ==========================================

  // changes: { title }, { pinned }, { projectId } or { archived },
  // for any chat in the list.
  const updateChatDetails = useCallback(
    async (chatId, changes) => {
      const response = await fetch(
        `/api/chats/${chatId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(changes),
        }
      );

      if (!response.ok) {
        throw await failure(response, "Failed to update chat");
      }

      const { chat } = await response.json();

      const details = {
        title: chat.title,
        pinned: Boolean(chat.pinned),
        projectId: chat.projectId || null,
        archived: Boolean(chat.archived),
      };

      updateChatInList({ _id: chatId, ...details });

      mergeOpenChat(chatId, details);

      if (changes.archived) await leaveChat(chatId);
    },
    [failure, updateChatInList, mergeOpenChat, leaveChat]
  );

  // ==========================================
  // MODELS
  // ==========================================

  // fields: { name, key, address, maxTokens }. Returns the model.
  const addModel = useCallback(async (fields) => {
    const response = await fetch("/api/models", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(fields),
    });

    if (!response.ok) {
      throw await failure(response, "The model was not saved");
    }

    const { model } = await response.json();

    setModels((previous) => [...previous, model]);

    return model;
  }, [failure]);

  const removeModel = useCallback(async (modelId) => {
    const response = await fetch(`/api/models/${modelId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      throw await failure(response, "The model was not removed");
    }

    setModels((previous) =>
      previous.filter((item) => item._id !== modelId)
    );
  }, [failure]);

  // ==========================================
  // PROJECTS
  // ==========================================

  // Without an id it creates the project.
  const saveProject = useCallback(async (projectId, fields) => {
    const project = await requestProject(
      failure,
      projectId ? `/${projectId}` : "",
      projectId ? "PATCH" : "POST",
      fields
    );

    setProjects((previous) =>
      projectId
        ? previous.map((item) =>
            item._id === projectId ? project : item
          )
        : [...previous, project]
    );

    return project;
  }, [failure]);

  // Takes chats that are gone off the screen. An empty screen opens
  // another chat by itself, see below.
  const closeDeletedChats = useCallback((isDeleted) => {
    for (const paneId of [...panesRef.current.order]) {
      const { chatId } = panesRef.current[paneId];

      if (!chatId || !isDeleted(chatId)) continue;

      if (panesRef.current.order.length > 1) closePane(paneId);
      else fillPane(paneId, {});
    }
  }, [closePane, fillPane]);

  /*
   * Deletes the project and its chats, for good. confirmed is what the
   * person agreed to, see lib/projects/projectDeletion.js. Returns how
   * many chats were deleted.
   */
  const deleteProject = useCallback(async (projectId, confirmed) => {
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(confirmed),
      }).catch((cause) => {
        throw Object.assign(
          new Error(
            "The app is not answering, so the project may not be deleted. Check the list once it works again.",
            { cause }
          ),
          { code: "app_unavailable" }
        );
      });

      if (!response.ok) {
        throw await failure(response, "The project could not be deleted");
      }

      const { chatIds } = await response.json();
      const deleted = new Set(chatIds);

      setProjects((previous) =>
        previous.filter((item) => item._id !== projectId)
      );
      setChats((previous) =>
        previous.filter((chat) => !deleted.has(chat._id))
      );
      closeDeletedChats((chatId) => deleted.has(chatId));

      return deleted.size;
    } catch (error) {
      // Show what there really is, also when it failed halfway.
      await loadChats()
        .then((left) => {
          const ids = new Set(left.map((chat) => chat._id));

          closeDeletedChats((chatId) => !ids.has(chatId));
        })
        .catch(() => {});

      throw error;
    }
  }, [failure, loadChats, closeDeletedChats]);

  // ==========================================
  // INITIAL LOAD
  // ==========================================

  useEffect(() => {
    loadChats().catch((error) => {
      logError("Initial chat loading:", error);
    });
  }, [loadChats]);

  // Goes on by itself once MongoDB runs. Each failure starts it again.
  useEffect(() => {
    if (!connectionProblem) return;

    const timer = setTimeout(
      () => loadChats().catch(() => {}),
      RETRY_DELAY
    );

    return () => clearTimeout(timer);
  }, [connectionProblem, loadChats]);

  // Then the chats that could not be opened before are.
  useEffect(() => {
    if (connectionProblem) return;

    const { order, ...current } = panesRef.current;

    order.forEach((paneId) => {
      const { chatId, chat, isLoading } = current[paneId];

      if (!chatId || chat || isLoading) return;

      openChat(chatId, paneId).catch((error) => {
        logError("Opening a chat again:", error);
      });
    });
  }, [connectionProblem, openChat]);

  const isRestored = useRef(false);

  // Never an empty screen while there are chats.
  useEffect(() => {
    if (isLoadingChats) return;

    const isFirst = !isRestored.current;
    isRestored.current = true;

    const { order, focused, ...current } = panesRef.current;

    if (order.length > 1 || current[focused].chatId) return;

    const available = chats.filter((chat) => !chat.archived);

    const open = (chatId, paneId) =>
      openChat(chatId, paneId).catch((error) => {
        logError("Initial chat opening:", error);
      });

    if (isFirst) {
      const [left, right] = readOpenChats().filter((chatId) =>
        available.some((chat) => chat._id === chatId)
      );

      if (left && right && left !== right) {
        open(left, focused);
        open(right, otherPane(focused));
        focusPane(focused);
        return;
      }
    }

    if (available.length) open(available[0]._id);
  }, [isLoadingChats, chats, panes, openChat, focusPane]);

  const openChatIds = panes.order
    .map((paneId) => panes[paneId].chatId)
    .filter(Boolean)
    .join();

  useEffect(() => {
    if (!isRestored.current) return;

    saveOpenChats(openChatIds.split(","));
  }, [openChatIds]);

  // ==========================================
  // CONTEXT VALUE
  // ==========================================

  const value = useMemo(
    () => ({
      chats,
      projects,
      engines,
      addModel,
      removeModel,
      isLoadingChats,
      connectionProblem,
      loadChats,
      reloadAfterImport,

      panes,
      focusPane,
      closePane,

      openChat,
      openChatBeside,
      createChat,
      deleteChat,
      saveMessage,
      showSavedMessage,
      refreshChat,

      updateChatSettings,
      updateCurrentEngine,
      updateChatDetails,

      saveProject,
      deleteProject,

      isMarkdownFormatEnabled,
      setIsMarkdownFormatEnabled,
    }),
    [
      chats,
      projects,
      engines,
      addModel,
      removeModel,
      isLoadingChats,
      connectionProblem,
      loadChats,
      reloadAfterImport,
      panes,
      focusPane,
      closePane,
      openChat,
      openChatBeside,
      createChat,
      deleteChat,
      saveMessage,
      showSavedMessage,
      refreshChat,
      updateChatSettings,
      updateCurrentEngine,
      updateChatDetails,
      saveProject,
      deleteProject,
      isMarkdownFormatEnabled,
    ]
  );

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  );
}

export default ChatContext;
