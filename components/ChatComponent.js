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
  MessageSquareIcon,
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

import ChatControls from "./ChatControls";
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
  engine,
  isMarkdownEnabled,
  onToggleMarkdown,
}) {
  const label = isMarkdownEnabled
    ? "Show plain text"
    : "Show formatted text";

  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-[#93c5fd]">
          <MessageSquareIcon className="size-4" />
        </div>

        <div className="min-w-0">
          <div
            dir="auto"
            className="truncate text-left text-sm font-semibold"
          >
            {title}
          </div>

          {engine && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <CpuIcon className="size-3 shrink-0" />
              <span className="truncate">{engine}</span>
            </div>
          )}
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-pressed={isMarkdownEnabled}
        title={label}
        aria-label={label}
        className="aria-pressed:text-[#93c5fd]"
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
        <div className="mx-auto mb-3.5 flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-[#93c5fd]">
          <MessageSquareIcon className="size-5" />
        </div>

        <h3 className="text-base font-semibold">{title}</h3>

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

  // Also after a reload, when the notice itself is gone.
  const isUnanswered =
    !isLoading && !problem && last?.role === "user";

  return (
    <MessageScroller>
      <div className="relative min-h-0 flex-1">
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
            <EmptyState title="Loading conversation">
              Restoring your messages and conversation
              settings...
            </EmptyState>
          ) : !activeChatId ? (
            <EmptyState title="Start a conversation">
              Create a new chat from the sidebar, choose
              your model and start talking.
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
