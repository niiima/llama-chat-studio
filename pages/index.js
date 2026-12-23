import {
  useContext,
  useEffect,
  useState,
} from "react";

import Head from "next/head";

import { experimentalEngines as engines } from "../model/model.js";

import ChatComponent from "../components/ChatComponent";

import ChatContext from "../context/ChatContext.js";
import AIContext from "../context/AIContext.js";
import UIContext from "../context/UIContext.js";

import Sidebar from "../components/Sidebar/Sidebar.js";
import ConversationList from "../components/Sidebar/ConversationList.js";
import ProjectDialog from "../components/Sidebar/ProjectDialog.js";
import ProjectStrip from "../components/Sidebar/ProjectStrip.js";

import useChat from "../hooks/useChat";

export default function MyPage() {
  const {
    asideExpanded,
    closeAsideIfNarrow,
  } = useContext(UIContext);

  const {
    chats,
    activeChat,
    activeChatId,

    isLoadingChats,
    isLoadingConversation,

    createChat,
    selectChat,
    deleteChat,
    updateChatDetails,

    projects,
    saveProject,
    deleteProject,

    updateActiveChatSettings,
    updateCurrentEngine,
  } = useContext(ChatContext);

  const {
    AIstate,
    activeEngine,
    setActiveEngine,
    setAIState,
  } = useContext(AIContext);

  const [systemPrompt, setSystemPrompt] =
    useState("");

  // The project listed in the sidebar. null: all chats.
  const [selectedProjectId, setSelectedProjectId] =
    useState(null);

  // Open dialog: { project }, without a project for a new one.
  const [projectDialog, setProjectDialog] = useState(null);

  const selectedProject =
    projects.find(
      (project) => project._id === selectedProjectId
    ) || null;

  // ==========================================
  // LOAD ACTIVE CHAT SETTINGS
  // ==========================================

  useEffect(() => {
    if (!activeChat) return;

    const settings = activeChat.settings || {};

    setSystemPrompt(settings.systemPrompt || "");

    setAIState((previous) => ({
      ...previous,
      temperature:
        settings.temperature ?? previous.temperature,
      top_p:
        settings.top_p ?? previous.top_p,
      top_k:
        settings.top_k ?? previous.top_k,
      frequency_penalty:
        settings.frequency_penalty ??
        previous.frequency_penalty,
      presence_penalty:
        settings.presence_penalty ??
        previous.presence_penalty,
      max_response_tokens:
        settings.max_response_tokens ??
        previous.max_response_tokens,
      mode:
        settings.mode ?? previous.mode,
      act:
        settings.act ?? previous.act,
    }));

    const storedEngine = engines.find(
      (engine) =>
        engine.key === activeChat.currentEngine
    );

    if (storedEngine) {
      setActiveEngine(storedEngine);
    }
  }, [activeChat?._id]);

  useEffect(() => {
    if (isLoadingChats) return;
    if (activeChatId) return;
    if (chats.length === 0) return;

    selectChat(chats[0]._id);
  }, [isLoadingChats, activeChatId, chats.length]);

  // ==========================================
  // CHAT GENERATION
  // ==========================================

  const {
    stream,
    notice,
    sendMessage,
    editMessage,
    regenerate,
    retry,
    stop,
    dismissNotice,
  } = useChat({
    activeEngine,
    activeChat,
    systemPrompt,
  });

  // ==========================================
  // NEW CHAT
  // ==========================================

  const handleSelectChat = (chatId) => {
    closeAsideIfNarrow();

    selectChat(chatId).catch((error) => {
      console.error("handleSelectChat:", error);
    });
  };

  const handleNewChat = async () => {
    closeAsideIfNarrow();

    const projectId = selectedProject?._id || null;

    const current = chats.find(
      (chat) => chat._id === activeChatId
    );

    const isSameProject =
      (current?.projectId || null) === projectId;

    // One empty chat is enough.
    if (
      isSameProject &&
      current?.messagesCount === 0 &&
      stream?.chatId !== activeChatId
    ) {
      return;
    }

    if (!activeEngine?.key) {
      console.error(
        "Cannot create chat without an engine"
      );

      return;
    }

    try {
    await createChat(
      activeEngine.key,
      {
        // Written for the chats of one project only.
        systemPrompt:
          (isSameProject && systemPrompt) || "",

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
          AIstate.frequency_penalty ??
          0,

        presence_penalty:
          AIstate.presence_penalty ??
          0,

        max_response_tokens:
          AIstate.max_response_tokens ??
          activeEngine.max_response_tokens ??
          2048,

        mode:
          AIstate.mode || "",

        act:
          AIstate.act || "",

        enableThinking: true,
        showReasoning: true,
      },
      projectId
    );
    } catch (error) {
      console.error(
        "handleNewChat:",
        error
      );
    }
  };

  // ==========================================
  // PROJECTS
  // ==========================================

  const handleSaveProject = async (fields) => {
    const project = await saveProject(
      projectDialog.project?._id,
      fields
    );

    setSelectedProjectId(project._id);
  };

  // ==========================================
  // ENGINE CHANGE
  // ==========================================

  const handleEngineChange = async (
    engineKey
  ) => {
    const engine =
      engines.find(
        (item) =>
          item.key === engineKey
      );

    if (!engine) return;

    /*
     * Update local AI state immediately.
     */
    setActiveEngine(engine);

    /*
     * Persist the selected engine on this
     * conversation.
     *
     * This means the next response uses it.
     */
    if (activeChatId) {
      try {
        await updateCurrentEngine(
          engine.key
        );
      } catch (error) {
        console.error(
          "Failed to update current engine:",
          error
        );
      }
    }
  };

  // ==========================================
  // SYSTEM PROMPT
  // ==========================================

  const handleSystemPromptChange = (
    value
  ) => {
    setSystemPrompt(value);
  };

  const handleSystemPromptBlur = async () => {
    if (!activeChatId) return;

    try {
      await updateActiveChatSettings({
        systemPrompt,
      });
    } catch (error) {
      console.error(
        "Failed to save system prompt:",
        error
      );
    }
  };

  // Reasoning handlers

  const handleThinkingChange = async (value) => {
    console.log(
      ">>> handleThinkingChange called:",
      value
    );

    try {
      const updatedChat =
        await updateActiveChatSettings({
          enableThinking: value,
        });

      // console.log(
      //   ">>> updated chat:",
      //   updatedChat
      // );
    } catch (error) {
      console.error(
        "Failed to update thinking setting:",
        error
      );
    }
  };

  const handleShowReasoningChange = async (value) => {
    // console.log(
    //   ">>> handleShowReasoningChange called:",
    //   value
    // );

    try {
      const updatedChat =
        await updateActiveChatSettings({
          showReasoning: value,
        });


    } catch (error) {
      console.error(
        "Failed to update reasoning visibility:",
        error
      );
    }
  };

  // AI settings 

  const handleModeChange = async (value) => {
    setAIState((previous) => ({
      ...previous,
      mode: value,
    }));

    try {
      await updateActiveChatSettings({
        mode: value,
      });
    } catch (error) {
      console.error(
        "Failed to update mode:",
        error
      );
    }
  };

  const handleActChange = async (value) => {
    setAIState((previous) => ({
      ...previous,
      act: value,
    }));

    try {
      await updateActiveChatSettings({
        act: value,
      });
    } catch (error) {
      console.error(
        "Failed to update act:",
        error
      );
    }
  };

  // ==========================================
  // RENDER
  // ==========================================

return (
  <>
    <Head>
      <title>LlamaChat Studio</title>
    </Head>

    <Sidebar
      strip={
        <ProjectStrip
          projects={projects}
          selectedProjectId={selectedProject?._id}
          onSelect={setSelectedProjectId}
          onCreate={() => setProjectDialog({})}
        />
      }
    >
      <ConversationList
        // Each project starts with an empty search.
        key={selectedProject?._id || "all"}
        chats={chats}
        projects={projects}
        project={selectedProject}
        onEditProject={() =>
          setProjectDialog({ project: selectedProject })
        }
        activeChatId={activeChatId}
        answeringChatId={stream?.chatId}
        loading={isLoadingChats}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onUpdateChat={updateChatDetails}
        onDeleteChat={deleteChat}
      />
    </Sidebar>

    {projectDialog && (
      <ProjectDialog
        project={projectDialog.project}
        onSave={handleSaveProject}
        onDelete={() =>
          deleteProject(projectDialog.project._id)
        }
        onClose={() => setProjectDialog(null)}
      />
    )}

    <main
      className="app-main"
      data-aside={asideExpanded}
    >
      <ChatComponent
        stream={stream}
        notice={notice}
        onSend={sendMessage}
        onEdit={editMessage}
        onRegenerate={regenerate}
        onRetry={retry}
        onStop={stop}
        onDismissNotice={dismissNotice}
        isLoadingConversation={
          isLoadingConversation
        }
        engines={engines}
        activeEngine={activeEngine}
        onEngineChange={
          handleEngineChange
        }
        systemPrompt={systemPrompt}
        onSystemPromptChange={
          setSystemPrompt
        }
        onSystemPromptBlur={
          handleSystemPromptBlur
        }
        mode={AIstate.mode}
        act={AIstate.act}
        onModeChange={handleModeChange}
        onActChange={handleActChange}
        enableThinking={
          activeChat?.settings?.enableThinking ??
          true
        }
        onThinkingChange={
          handleThinkingChange
        }
        onShowReasoningChange={
          handleShowReasoningChange
        }
      />
    </main>
  </>
);
}