import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";

import {
  CircleAlertIcon,
  CpuIcon,
  PanelLeftIcon,
  XIcon,
} from "lucide-react";

import { BsMarkdown } from "react-icons/bs";

import { Button } from "@/components/ui/button";
import {
  Marker,
  MarkerContent,
  MarkerIcon,
} from "@/components/ui/marker";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";

import ChatContext from "../context/ChatContext";
import UIContext from "../context/UIContext";

import ChatControls from "./ChatControls";
import Logo from "./Logo";
import ProjectIcon from "./Sidebar/ProjectIcon";
import ChatMessage from "./chat/ChatMessage";
import Composer from "./chat/Composer";

// Keeps one function for the memoized messages.
function useStableCallback(callback) {
  const ref = useRef(callback);

  useEffect(() => {
    ref.current = callback;
  });

  return useCallback((...args) => ref.current(...args), []);
}

function ChatHeader({
  title,
  project,
  engine,
  isMarkdownEnabled,
  onToggleMarkdown,
}) {
  const { asideExpanded, setAsideExpanded } =
    useContext(UIContext);

  const label = isMarkdownEnabled
    ? "Show plain text"
    : "Show formatted text";

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        {!asideExpanded && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Show sidebar"
            aria-label="Show sidebar"
            onClick={() => setAsideExpanded(true)}
          >
            <PanelLeftIcon />
          </Button>
        )}

        <div className="min-w-0">
          <div
            dir="auto"
            className="truncate text-left text-sm font-semibold"
          >
            {title}
          </div>

          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            {project && (
              <>
                <ProjectIcon
                  icon={project.icon}
                  color={project.color}
                  className="size-3 shrink-0"
                />
                <span className="mr-2 truncate">
                  {project.name}
                </span>
              </>
            )}

            {engine && (
              <>
                <CpuIcon className="size-3 shrink-0" />
                <span className="truncate">{engine}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-pressed={isMarkdownEnabled}
        title={label}
        aria-label={label}
        className="aria-pressed:text-[var(--app-accent-soft)]"
        onClick={onToggleMarkdown}
      >
        <BsMarkdown />
      </Button>
    </header>
  );
}

function EmptyState({ title, children }) {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="max-w-md text-center">
        <Logo className="mx-auto mb-4 h-20 w-auto" />

        <h3 className="text-lg font-bold">{title}</h3>

        <p className="mt-1.5 text-sm text-muted-foreground">
          {children}
        </p>
      </div>
    </div>
  );
}

function Notice({ text, onRetry, onDismiss }) {
  return (
    <Marker role="status" className="items-start">
      <MarkerIcon className="mt-1 text-destructive">
        <CircleAlertIcon />
      </MarkerIcon>

      <MarkerContent className="flex-1 pt-0.5 wrap-anywhere">
        {text}
      </MarkerContent>

      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
        >
          Try again
        </Button>
      )}

      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          title="Dismiss"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          <XIcon />
        </Button>
      )}
    </Marker>
  );
}

function Conversation({
  chatId,
  drafts,
  messages,
  markdown,
  showReasoning,
  isLoading,
  stream,
  notice,
  onSend,
  onEdit,
  onRegenerate,
  onRetry,
  onStop,
  onDismissNotice,
}) {
  // Both can belong to a chat that is not on screen.
  const answer = stream?.chatId === chatId ? stream : null;
  const problem = notice?.chatId === chatId ? notice : null;

  const handleEdit = useStableCallback(onEdit);
  const handleRegenerate = useStableCallback(onRegenerate);

  const replaceFrom = answer?.replaceFrom;

  const visible = useMemo(() => {
    const index = replaceFrom
      ? messages.findIndex(
          (message) => message._id === replaceFrom
        )
      : -1;

    return index === -1 ? messages : messages.slice(0, index);
  }, [messages, replaceFrom]);

  const last = visible[visible.length - 1];

  const isEmpty = !last && !answer && !problem;

  // Also after a reload, when the notice itself is gone.
  const isUnanswered =
    !isLoading && !problem && last?.role === "user";

  return (
    <MessageScroller>
      <div className="relative min-h-0 flex-1">
        {isEmpty && (
          <div className="absolute inset-0">
            <EmptyState title="What do you want to ask?">
              Choose a model below, then write your
              message.
            </EmptyState>
          </div>
        )}

        <MessageScrollerViewport>
          <MessageScrollerContent className="mx-auto w-full max-w-3xl px-4 py-6">
            {visible.map((message, index) => (
              <ChatMessage
                key={message._id || index}
                message={message}
                markdown={markdown}
                showReasoning={showReasoning}
                isLast={index === visible.length - 1}
                disabled={isLoading}
                onEdit={handleEdit}
                onRegenerate={handleRegenerate}
              />
            ))}

            {answer?.userContent && (
              <ChatMessage
                message={{
                  role: "user",
                  content: answer.userContent,
                }}
                markdown={markdown}
              />
            )}

            {answer &&
              (answer.content ||
              (answer.reasoning && showReasoning) ? (
                <ChatMessage
                  message={{
                    role: "assistant",
                    content: answer.content,
                    reasoning: answer.reasoning,
                  }}
                  markdown={markdown}
                  showReasoning={showReasoning}
                />
              ) : (
                <Marker role="status">
                  <MarkerContent className="chat-shimmer">
                    {answer.reasoning
                      ? "Thinking…"
                      : "Waiting for the model…"}
                  </MarkerContent>
                </Marker>
              ))}

            {problem && (
              <Notice
                text={problem.text}
                onRetry={
                  problem.canRetry && !isLoading
                    ? onRetry
                    : undefined
                }
                onDismiss={onDismissNotice}
              />
            )}

            {isUnanswered && (
              <Notice
                text="This message has no answer yet."
                onRetry={onRetry}
              />
            )}
          </MessageScrollerContent>
        </MessageScrollerViewport>

        <MessageScrollerButton />
      </div>

      <Composer
        chatId={chatId}
        drafts={drafts}
        isAnswering={Boolean(answer)}
        isBusy={isLoading && !answer}
        onSend={onSend}
        onStop={onStop}
      />
    </MessageScroller>
  );
}

export default function ChatComponent({
  stream,
  notice,
  onSend,
  onEdit,
  onRegenerate,
  onRetry,
  onStop,
  onDismissNotice,

  isLoadingConversation,

  engines,
  activeEngine,
  onEngineChange,

  systemPrompt,
  onSystemPromptChange,
  onSystemPromptBlur,

  mode,
  act,
  onModeChange,
  onActChange,

  enableThinking,
  onThinkingChange,
  onShowReasoningChange,
}) {
  const {
    activeChatId,
    activeChat,
    activeProject,
    messages,
    isLoading,

    isMarkdownFormatEnabled,
    setIsMarkdownFormatEnabled,
  } = useContext(ChatContext);

  const draftsRef = useRef({});

  const showReasoning =
    activeChat?.settings?.showReasoning ?? true;

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="chat-ui dark flex min-h-0 flex-1 flex-col bg-background">
        <ChatHeader
          title={activeChat?.title || "New Chat"}
          project={activeProject}
          engine={activeChat?.currentEngine}
          isMarkdownEnabled={isMarkdownFormatEnabled}
          onToggleMarkdown={() =>
            setIsMarkdownFormatEnabled(
              (previous) => !previous
            )
          }
        />

        <div className="min-h-0 flex-1">
          {isLoadingConversation ? (
            <p
              role="status"
              className="p-8 text-center text-sm text-muted-foreground"
            >
              Loading chat…
            </p>
          ) : !activeChatId ? (
            <EmptyState title="No chat open">
              Press New chat in the sidebar, then choose a
              model below.
            </EmptyState>
          ) : (
            <Conversation
              key={activeChatId}
              chatId={activeChatId}
              drafts={draftsRef.current}
              messages={messages}
              markdown={isMarkdownFormatEnabled}
              showReasoning={showReasoning}
              isLoading={isLoading}
              stream={stream}
              notice={notice}
              onSend={onSend}
              onEdit={onEdit}
              onRegenerate={onRegenerate}
              onRetry={onRetry}
              onStop={onStop}
              onDismissNotice={onDismissNotice}
            />
          )}
        </div>
      </div>

      {/* AI generation controls */}
      <ChatControls
        engines={engines}
        activeEngine={activeEngine}
        onEngineChange={onEngineChange}
        systemPrompt={systemPrompt}
        onSystemPromptChange={onSystemPromptChange}
        onSystemPromptBlur={onSystemPromptBlur}
        mode={mode}
        act={act}
        onModeChange={onModeChange}
        onActChange={onActChange}
        enableThinking={enableThinking}
        showReasoning={showReasoning}
        onThinkingChange={onThinkingChange}
        onShowReasoningChange={onShowReasoningChange}
      />
    </div>
  );
}
