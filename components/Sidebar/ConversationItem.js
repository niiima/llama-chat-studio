import { useEffect, useRef, useState } from "react";

import moment from "moment";

import {
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

function RenameBox({ title, onSave, onCancel }) {
  const [text, setText] = useState(title);
  const inputRef = useRef(null);

  // Enter and Escape also take the focus away.
  const isDone = useRef(false);

  useEffect(() => {
    inputRef.current.select();
  }, []);

  const finish = (save) => {
    if (isDone.current) return;
    isDone.current = true;

    const next = text.trim();

    if (save && next && next !== title) onSave(next);
    else onCancel();
  };

  return (
    <input
      ref={inputRef}
      dir="auto"
      value={text}
      maxLength={200}
      aria-label="Chat title"
      onChange={(event) => setText(event.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;

        if (event.key === "Enter") finish(true);

        if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      className="h-9 w-full rounded-lg border border-ring bg-background px-2.5 text-sm outline-none"
    />
  );
}

function ConfirmDelete({ onConfirm, onCancel }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current.focus();
  }, []);

  return (
    <div
      className="flex h-9 items-center gap-1 rounded-lg bg-destructive/10 pr-1 pl-2.5"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <span className="min-w-0 flex-1 truncate text-sm">
        Delete this chat?
      </span>

      <Button
        ref={cancelRef}
        type="button"
        variant="ghost"
        size="sm"
        onClick={onCancel}
      >
        Cancel
      </Button>

      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={onConfirm}
      >
        Delete
      </Button>
    </div>
  );
}

function describe(chat) {
  const count = chat.messagesCount || 0;

  return [
    chat.title || "New Chat",
    `${count} ${count === 1 ? "message" : "messages"}`,
    `Last used ${moment(chat.updatedAt).fromNow()}`,
  ].join("\n");
}

export default function ConversationItem({
  chat,
  active,
  answering,
  onSelect,
  onUpdate,
  onDelete,
}) {
  // "rename", "delete" or null
  const [mode, setMode] = useState(null);
  const [error, setError] = useState("");

  const title = chat.title || "New Chat";

  const run = async (action, message) => {
    setMode(null);
    setError("");

    try {
      await action();
    } catch (problem) {
      console.error(message, problem);
      setError(message);
    }
  };

  const PinToggleIcon = chat.pinned ? PinOffIcon : PinIcon;
  const pinLabel = chat.pinned ? "Unpin" : "Pin";

  return (
    <li>
      {mode === "rename" ? (
        <RenameBox
          title={title}
          onCancel={() => setMode(null)}
          onSave={(next) =>
            run(
              () => onUpdate(chat._id, { title: next }),
              "The new title was not saved."
            )
          }
        />
      ) : mode === "delete" ? (
        <ConfirmDelete
          onCancel={() => setMode(null)}
          onConfirm={() =>
            run(
              () => onDelete(chat._id),
              "The chat was not deleted."
            )
          }
        />
      ) : (
        <div
          data-active={active}
          className="group/item relative flex h-9 items-center rounded-lg hover:bg-muted/60 data-[active=true]:bg-muted"
        >
          <button
            type="button"
            title={describe(chat)}
            aria-current={active ? "page" : undefined}
            onClick={() => onSelect(chat._id)}
            onDoubleClick={() => setMode("rename")}
            className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[active=true]/item:font-semibold"
          >
            {answering && (
              <span
                role="img"
                aria-label="Being answered"
                className="size-2 shrink-0 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
              />
            )}

            {/* dir: a long Persian title loses its end, not its start. */}
            <span
              dir="auto"
              className="min-w-0 flex-1 truncate text-left"
            >
              {title}
            </span>
          </button>

          {/* Always there on a touch screen, which has no hover. */}
          <div className="flex w-0 shrink-0 items-center overflow-hidden group-focus-within/item:w-auto group-focus-within/item:overflow-visible group-focus-within/item:pr-1 group-hover/item:w-auto group-hover/item:overflow-visible group-hover/item:pr-1 pointer-coarse:w-auto pointer-coarse:pr-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title={pinLabel}
              aria-label={`${pinLabel} ${title}`}
              onClick={() =>
                run(
                  () =>
                    onUpdate(chat._id, {
                      pinned: !chat.pinned,
                    }),
                  "The pin was not saved."
                )
              }
            >
              <PinToggleIcon />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Rename"
              aria-label={`Rename ${title}`}
              onClick={() => setMode("rename")}
            >
              <PencilIcon />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="hover:text-destructive"
              title="Delete"
              aria-label={`Delete ${title}`}
              onClick={() => setMode("delete")}
            >
              <Trash2Icon />
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="px-2.5 py-1 text-xs text-destructive"
        >
          {error}
        </p>
      )}
    </li>
  );
}
