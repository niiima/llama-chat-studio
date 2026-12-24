import { useEffect, useId, useRef, useState } from "react";

import moment from "moment";

import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CheckIcon,
  Columns2Icon,
  EllipsisIcon,
  FolderInputIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import ProjectIcon from "./ProjectIcon";
import { logError } from "../../lib/logError";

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
      className="flex min-h-9 flex-wrap items-center justify-end gap-1 rounded-lg bg-destructive/10 py-0.5 pr-1 pl-2.5"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <span className="min-w-0 flex-1 basis-28 truncate text-sm">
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

function MoveToProject({
  projects,
  projectId,
  onMove,
  onCancel,
}) {
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current
      .querySelector("[aria-pressed=true]")
      .focus();
  }, []);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="Move to project"
      className="my-1 flex flex-col gap-px rounded-lg border border-border bg-background p-1"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      {[{ _id: null, name: "No project" }, ...projects].map(
        (project) => {
          const isCurrent = project._id === projectId;

          return (
            <button
              key={project._id || "none"}
              type="button"
              aria-pressed={isCurrent}
              onClick={() =>
                isCurrent ? onCancel() : onMove(project._id)
              }
              className="flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              {project._id ? (
                <ProjectIcon
                  icon={project.icon}
                  color={project.color}
                  className="size-4 shrink-0"
                />
              ) : (
                <XIcon className="size-4 shrink-0 text-muted-foreground" />
              )}

              <span
                dir="auto"
                className="min-w-0 flex-1 truncate text-left"
              >
                {project.name}
              </span>

              {isCurrent && (
                <CheckIcon className="size-4 shrink-0" />
              )}
            </button>
          );
        }
      )}
    </div>
  );
}

function describe(chat) {
  const count = chat.messagesCount || 0;

  return [
    chat.title || "New Chat",
    ...(chat.source === "claude" ? ["Imported from Claude"] : []),
    `${count} ${count === 1 ? "message" : "messages"}`,
    `Last used ${moment(chat.updatedAt).fromNow()}`,
  ].join("\n");
}

/*
 * The part of a message that a search found. For the mouse only: the
 * button with the title does the same, and has this as its description.
 */
function Snippet({ id, hit, onClick }) {
  const { before, match, after } = hit.snippet;

  return (
    <button
      id={id}
      type="button"
      tabIndex={-1}
      onClick={onClick}
      className="-mt-1 w-full px-2.5 pb-2 outline-none"
    >
      <span
        dir="auto"
        className="line-clamp-2 text-start text-xs leading-4 wrap-anywhere text-muted-foreground"
      >
        {before}
        <mark className="rounded-xs bg-yellow-400/25 text-foreground">
          {match}
        </mark>
        {after}
        {hit.count > 1 && (
          <span className="sr-only">, in {hit.count} messages</span>
        )}
      </span>
    </button>
  );
}

/*
 * active: the chat in use. open: that one, or the one next to it.
 * hit: the message a search found in it, see useMessageSearch.
 */
export default function ConversationItem({
  chat,
  hit,
  projects,
  active,
  open,
  answering,
  onSelect,
  onOpenBeside,
  onUpdate,
  onDelete,
}) {
  // "rename", "move", "delete" or null
  const [mode, setMode] = useState(null);
  const [error, setError] = useState("");

  // In a narrow sidebar the actions have a row of their own.
  const [isMore, setIsMore] = useState(false);

  const title = chat.title || "New Chat";

  const snippetId = useId();
  const select = () => onSelect(chat._id, hit?.messageId);

  const project = projects.find(
    (item) => item._id === chat.projectId
  );

  const run = async (action, message) => {
    setMode(null);
    setError("");

    try {
      await action();
    } catch (problem) {
      logError(message, problem);
      setError(message);
    }
  };

  const PinToggleIcon = chat.pinned ? PinOffIcon : PinIcon;
  const pinLabel = chat.pinned ? "Unpin" : "Pin";

  const ArchiveToggleIcon = chat.archived
    ? ArchiveRestoreIcon
    : ArchiveIcon;
  const archiveLabel = chat.archived ? "Unarchive" : "Archive";

  return (
    <li
      className="@container/item"
      onMouseLeave={() => setIsMore(false)}
    >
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
          data-open={open}
          className="group/item relative flex min-h-9 flex-wrap items-center rounded-lg hover:bg-muted/60 data-[open=true]:bg-muted/50 data-[active=true]:bg-muted data-[active=true]:shadow-[inset_3px_0_0_var(--app-accent)]"
        >
          <button
            type="button"
            title={describe(chat)}
            aria-current={active ? "page" : undefined}
            aria-describedby={hit?.snippet ? snippetId : undefined}
            onClick={select}
            onDoubleClick={() => setMode("rename")}
            className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[active=true]/item:font-semibold"
          >
            {answering && (
              <span
                role="img"
                aria-label="Being answered"
                className="size-2 shrink-0 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
              />
            )}

            {/* The loose ones have a "Pinned" heading instead. */}
            {chat.pinned && !chat.archived && project && (
              <PinIcon
                role="img"
                aria-label="Pinned"
                className="size-3 shrink-0 text-muted-foreground"
              />
            )}

            {/* dir: a long Persian title loses its end, not its start. */}
            <span
              dir="auto"
              className="min-w-0 flex-1 truncate text-left"
            >
              {title}
            </span>

            {chat.source === "claude" && (
              <span className="shrink-0 rounded-sm border border-border px-1 group-hover/item:hidden text-[0.625rem] leading-4 font-normal text-muted-foreground">
                Claude
              </span>
            )}

          </button>

          {/* Too little room for all of them next to the title. */}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="More actions"
            aria-label={`More actions for ${title}`}
            aria-expanded={isMore}
            onClick={() => setIsMore(!isMore)}
            className="w-0 overflow-hidden group-focus-within/item:mr-1 group-focus-within/item:w-6 group-hover/item:mr-1 group-hover/item:w-6 pointer-coarse:mr-1 pointer-coarse:w-6 @min-[15rem]/item:hidden"
          >
            <EllipsisIcon />
          </Button>

          {/* Always there on a touch screen, which has no hover. */}
          <div
            data-more={isMore}
            className="flex w-0 shrink-0 items-center overflow-hidden group-focus-within/item:w-auto group-focus-within/item:overflow-visible group-focus-within/item:pr-1 group-hover/item:w-auto group-hover/item:overflow-visible group-hover/item:pr-1 pointer-coarse:w-auto pointer-coarse:pr-1 @max-[15rem]/item:data-[more=false]:hidden @max-[15rem]/item:data-[more=true]:w-full! @max-[15rem]/item:data-[more=true]:justify-end @max-[15rem]/item:data-[more=true]:overflow-visible @max-[15rem]/item:data-[more=true]:pb-1"
          >
            {!open && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title="Open to the side"
                aria-label={`Open ${title} to the side`}
                onClick={() => onOpenBeside(chat._id)}
              >
                <Columns2Icon />
              </Button>
            )}

            {!chat.archived && (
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
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title={archiveLabel}
              aria-label={`${archiveLabel} ${title}`}
              onClick={() =>
                run(
                  () =>
                    onUpdate(chat._id, {
                      archived: !chat.archived,
                    }),
                  chat.archived
                    ? "The chat was not unarchived."
                    : "The chat was not archived."
                )
              }
            >
              <ArchiveToggleIcon />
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

            {projects.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title="Move to project"
                aria-label={`Move ${title} to a project`}
                aria-expanded={mode === "move"}
                onClick={() =>
                  setMode(mode === "move" ? null : "move")
                }
              >
                <FolderInputIcon />
              </Button>
            )}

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

          {hit?.snippet && (
            <Snippet id={snippetId} hit={hit} onClick={select} />
          )}
        </div>
      )}

      {mode === "move" && (
        <MoveToProject
          projects={projects}
          projectId={project?._id || null}
          onCancel={() => setMode(null)}
          onMove={(projectId) =>
            run(
              () => onUpdate(chat._id, { projectId }),
              "The chat was not moved."
            )
          }
        />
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
