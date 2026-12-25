import { useCallback, useContext, useEffect, useRef, useState } from "react";

import Head from "next/head";

import ChatPanes from "../components/ChatPanes";
import ChatComponent from "../components/ChatComponent";
import ConnectionProblem from "../components/ConnectionProblem";
import Notification from "../components/Notification";

import ChatContext, { otherPane } from "../context/ChatContext.js";
import UIContext from "../context/UIContext.js";

import Sidebar from "../components/Sidebar/Sidebar.js";
import ConversationList from "../components/Sidebar/ConversationList.js";
import DataDock from "../components/Sidebar/DataDock.js";
import ProjectDialog from "../components/Sidebar/ProjectDialog.js";
import ProjectStrip from "../components/Sidebar/ProjectStrip.js";

import SettingsSidebar from "../components/Settings/SettingsSidebar.js";
import SettingsDialog from "../components/SettingsDialog.js";

import useChat from "../hooks/useChat";
import usePane from "../hooks/usePane";
import useProjectTree from "../hooks/useProjectTree";
import { logError } from "../lib/logError";
import { countChats } from "../lib/projects/projectDeletion";

// The settings a new chat takes over from the chat in use.
function copySettings({ engine, AIstate, systemPrompt }, isSameProject) {
  return {
    // Written for the chats of one project only.
    systemPrompt: (isSameProject && systemPrompt) || "",

    temperature:
      AIstate.temperature ?? engine.temperature ?? 0.6,
    top_p: AIstate.top_p ?? engine.top_p ?? 0.95,
    top_k: AIstate.top_k ?? engine.top_k ?? 40,
    frequency_penalty: AIstate.frequency_penalty ?? 0,
    presence_penalty: AIstate.presence_penalty ?? 0,
    max_response_tokens:
      AIstate.max_response_tokens ??
      engine.max_response_tokens ??
      2048,
    max_tokens: AIstate.max_tokens ?? engine.maxTokens ?? null,

    mode: AIstate.mode || "",
    act: AIstate.act || "",

    enableThinking: true,
    showReasoning: true,
  };
}

export default function MyPage() {
  const { aside, settingsOpen, closeDrawer } =
    useContext(UIContext);

  const {
    chats,
    isLoadingChats,
    connectionProblem,
    loadChats,
    reloadAfterImport,

    panes,
    closePane,

    openChat,
    openChatBeside,
    createChat,
    deleteChat,
    updateChatDetails,

    projects,
    saveProject,
    deleteProject,
  } = useContext(ChatContext);

  // Both always run, so that each keeps its settings.
  const bothPanes = { a: usePane("a"), b: usePane("b") };

  // The chat that the sidebar and the AI settings act on.
  const focused = bothPanes[panes.focused];

  const {
    streams,
    notices,
    sendMessage,
    editMessage,
    regenerate,
    retry,
    stop,
    dismissNotice,
  } = useChat();

  // Unfinished messages by chat id.
  const draftsRef = useRef({});

  // The projects in the sidebar.
  const tree = useProjectTree();
  const { reveal } = tree;

  // The list in the sidebar: "chats" or "archive".
  const [view, setView] = useState("chats");

  // The message a search found, shown in its chat.
  const [target, setTarget] = useState(null);

  // Open dialog: { project }, without a project for a new one.
  const [projectDialog, setProjectDialog] = useState(null);

  // The project deleted last: { name, count }, until it is dismissed.
  const [deletedProject, setDeletedProject] = useState(null);
  const dismissDeleted = useCallback(() => setDeletedProject(null), []);

  const [isSettingsDialogOpen, setIsSettingsDialogOpen] =
    useState(false);

  const selectedProject =
    projects.find(
      (project) => project._id === tree.selectedId
    ) || null;

  // The sidebar follows the chat in use to its project.
  const activeChat = chats.find(
    (chat) => chat._id === focused.chatId
  );
  const activeChatId = activeChat?._id;
  const activeProjectId = activeChat?.projectId || null;

  useEffect(() => {
    if (activeChatId) reveal(activeProjectId);
  }, [activeChatId, activeProjectId, reveal]);

  // ==========================================
  // CHATS
  // ==========================================

  // messageId: the message to show, instead of the newest one.
  const handleSelectChat = (chatId, messageId) => {
    closeDrawer();
    setTarget(messageId ? { chatId, messageId } : null);

    // Also when it was open already.
    reveal(chats.find((chat) => chat._id === chatId)?.projectId || null);

    openChat(chatId).catch((error) => {
      logError("handleSelectChat:", error);
    });
  };

  const handleOpenBeside = (chatId) => {
    closeDrawer();

    openChatBeside(chatId).catch((error) => {
      logError("handleOpenBeside:", error);
    });
  };

  const isUnused = (chat) =>
    chat.messagesCount === 0 &&
    !chat.archived &&
    !(chat._id in streams);

  const handleNewChat = async (
    projectId = selectedProject?._id || null
  ) => {
    closeDrawer();
    setView("chats");
    reveal(projectId);

    const current = chats.find(
      (chat) => chat._id === focused.chatId
    );

    const isSameProject =
      (current?.projectId || null) === projectId;

    // One empty chat is enough.
    if (current && isSameProject && isUnused(current)) return;

    try {
      await createChat(
        focused.paneId,
        focused.engine,
        copySettings(focused, isSameProject),
        projectId
      );
    } catch (error) {
      logError("handleNewChat:", error);
    }
  };

  // A new chat next to the open one, in the same project.
  const handleNewChatBeside = async (pane) => {
    const projectId = pane.project?._id || null;

    const unused = chats.find(
      (chat) =>
        isUnused(chat) &&
        chat._id !== pane.chatId &&
        (chat.projectId || null) === projectId &&
        chat.currentEngine === pane.engine.key
    );

    try {
      if (unused) {
        await openChatBeside(unused._id);
      } else {
        await createChat(
          otherPane(pane.paneId),
          pane.engine,
          copySettings(pane, true),
          projectId
        );
      }
    } catch (error) {
      logError("handleNewChatBeside:", error);
    }
  };

  const handleUnarchive = async (chatId) => {
    try {
      await updateChatDetails(chatId, { archived: false });

      setView("chats");
    } catch (error) {
      logError("handleUnarchive:", error);
    }
  };

  const handleDeleteChat = async (chatId) => {
    await deleteChat(chatId);

    // Nobody can read the rest of its answer.
    stop(chatId);
  };

  // ==========================================
  // PROJECTS
  // ==========================================

  const handleSaveProject = async (fields) => {
    const project = await saveProject(
      projectDialog.project?._id,
      fields
    );

    reveal(project._id);
  };

  // The newest version of it, also when it changed while it is open.
  const dialogProject =
    projects.find(
      (project) => project._id === projectDialog?.project?._id
    ) || projectDialog?.project;

  const dialogChats = dialogProject
    ? chats.filter((chat) => chat.projectId === dialogProject._id)
    : [];

  const handleDeleteProject = async (confirmed) => {
    const { _id, name } = dialogProject;

    setDeletedProject(null);

    const count = await deleteProject(_id, confirmed);

    setDeletedProject({ name, count });
  };

  // ==========================================
  // RENDER
  // ==========================================

  const isSplit = panes.order.length > 1;

  const head = (
    <Head>
      <title>LlamaChat Studio</title>
    </Head>
  );

  // Without any chats loaded, there is nothing else to show.
  if (connectionProblem && isLoadingChats) {
    return (
      <>
        {head}
        <ConnectionProblem
          problem={connectionProblem}
          onRetry={loadChats}
        />
      </>
    );
  }

  return (
    <>
      {head}

      {connectionProblem && (
        <ConnectionProblem
          isBanner
          problem={connectionProblem}
          onRetry={loadChats}
        />
      )}

      {deletedProject && (
        <Notification onClose={dismissDeleted}>
          Deleted the project{" "}
          <bdi className="font-semibold">{deletedProject.name}</bdi>
          {deletedProject.count > 0
            ? ` and its ${countChats(deletedProject.count)}.`
            : ". It had no chats."}
        </Notification>
      )}

      <Sidebar
        strip={
          <ProjectStrip
            projects={projects}
            selectedProjectId={selectedProject?._id}
            view={view}
            onSelect={reveal}
            onViewChange={setView}
            onNewChat={handleNewChat}
            onNewProject={() => setProjectDialog({})}
            onSettings={() => setIsSettingsDialogOpen(true)}
          />
        }
      >
        <ConversationList
          chats={chats}
          projects={projects}
          tree={{ ...tree, selectedId: selectedProject?._id }}
          onSelectProject={reveal}
          onNewChat={handleNewChat}
          onNewProject={() => setProjectDialog({})}
          onEditProject={(project) =>
            setProjectDialog({ project })
          }
          view={view}
          onViewChange={setView}
          activeChatId={focused.chatId}
          openChatIds={panes.order.map(
            (paneId) => panes[paneId].chatId
          )}
          answeringChatIds={Object.keys(streams)}
          loading={isLoadingChats}
          onSelectChat={handleSelectChat}
          onOpenBeside={handleOpenBeside}
          onUpdateChat={updateChatDetails}
          onDeleteChat={handleDeleteChat}
        />

        <DataDock
          onImport={reloadAfterImport}
          onRestore={loadChats}
        />
      </Sidebar>

      {isSettingsDialogOpen && (
        <SettingsDialog
          onAdded={focused.changeEngine}
          onClose={() => setIsSettingsDialogOpen(false)}
        />
      )}

      {projectDialog && (
        <ProjectDialog
          project={dialogProject}
          chats={dialogChats}
          answeringCount={
            dialogChats.filter((chat) => chat._id in streams).length
          }
          onSave={handleSaveProject}
          onDelete={handleDeleteProject}
          onClose={() => setProjectDialog(null)}
        />
      )}

      <main
        className="app-main"
        data-aside={aside}
        data-settings={settingsOpen}
      >
        <ChatPanes answeringChatIds={Object.keys(streams)}>
          {(paneId) => {
            const pane = bothPanes[paneId];
            const { chatId } = pane;

            return (
              <ChatComponent
                pane={pane}
                isFocused={paneId === panes.focused}
                drafts={draftsRef.current}
                target={target?.chatId === chatId ? target : null}
                stream={streams[chatId]}
                isBusy={chatId in streams}
                isQueued={Object.keys(streams).indexOf(chatId) > 0}
                notice={notices[chatId]}
                onSend={(message) => sendMessage(pane, message)}
                onEdit={(messageId, message) =>
                  editMessage(pane, messageId, message)
                }
                onRegenerate={(messageId) =>
                  regenerate(pane, messageId)
                }
                onRetry={() => retry(pane)}
                onStop={() => stop(chatId)}
                onDismissNotice={() => dismissNotice(chatId)}
                onUnarchive={() => handleUnarchive(chatId)}
                onNewChatBeside={
                  !isSplit && chatId
                    ? () => handleNewChatBeside(pane)
                    : undefined
                }
                onClose={
                  isSplit ? () => closePane(paneId) : undefined
                }
              />
            );
          }}
        </ChatPanes>
      </main>

      <SettingsSidebar
        panes={bothPanes}
        focused={focused}
        isSplit={isSplit}
      />
    </>
  );
}
