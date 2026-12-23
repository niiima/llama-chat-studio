import { useContext, useRef } from "react";

import { ResizeHandle } from "@/components/ui/resize-handle";

import ChatContext from "../context/ChatContext";
import UIContext, { SPLIT } from "../context/UIContext";

const percent = (share) => Math.round(share * 100);

const clampSplit = (share) =>
  Math.min(SPLIT.max, Math.max(SPLIT.min, share));

/*
 * One chat, or two next to each other. Where two do not fit, only the
 * one in use shows, with tabs above it. The sizes are in GlobalStyles.
 *
 * children(paneId) draws one chat.
 */
export default function ChatPanes({ answeringChatIds, children }) {
  const { panes, focusPane } = useContext(ChatContext);
  const { split, updateLayout } = useContext(UIContext);

  const rowRef = useRef(null);

  const isSplit = panes.order.length > 1;

  // x: where the line between the chats is, from the window's edge.
  const handleResize = (x, isDone) => {
    const row = rowRef.current.getBoundingClientRect();
    const next = clampSplit((x - row.left) / row.width);

    // While dragging, only the style changes. That stays smooth.
    document.documentElement.style.setProperty("--split", next);

    if (isDone) updateLayout({ split: next });
  };

  return (
    <div className="chat-panes" data-split={isSplit}>
      {isSplit && (
        <div className="chat-tabs">
          <div
            role="group"
            aria-label="Open chats"
            className="chat-ui dark flex gap-1 border-b border-border bg-background p-1.5"
          >
            {panes.order.map((paneId) => {
              const { chatId, chat } = panes[paneId];

              return (
                <button
                  key={paneId}
                  type="button"
                  aria-pressed={paneId === panes.focused}
                  onClick={() => focusPane(paneId)}
                  className="flex h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-md px-2.5 text-sm text-muted-foreground outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-muted aria-pressed:font-semibold aria-pressed:text-foreground"
                >
                  {answeringChatIds.includes(chatId) && (
                    <span
                      role="img"
                      aria-label="Being answered"
                      className="size-2 shrink-0 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
                    />
                  )}

                  <span dir="auto" className="truncate">
                    {chat?.title || "New Chat"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div ref={rowRef} className="chat-row">
        {panes.order.map((paneId, index) => (
          <section
            key={paneId}
            aria-label={panes[paneId].chat?.title || "New Chat"}
            className="chat-pane"
            data-focused={paneId === panes.focused}
          >
            <div
              className="flex min-w-0 flex-1"
              // Not on pointer down: a text box in the AI settings has
              // to save its text for the old chat first.
              onFocusCapture={() => focusPane(paneId)}
              onClickCapture={() => focusPane(paneId)}
            >
              {children(paneId)}
            </div>

            {isSplit && index === 0 && (
              <ResizeHandle
                side="left"
                label="Width of the left chat, in percent"
                className="chat-split-handle"
                value={percent(split)}
                min={percent(SPLIT.min)}
                max={percent(SPLIT.max)}
                onResize={handleResize}
                onStep={(change) =>
                  updateLayout({
                    split: clampSplit(
                      split + change / rowRef.current.offsetWidth
                    ),
                  })
                }
                onReset={() =>
                  updateLayout({ split: SPLIT.initial })
                }
              />
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
