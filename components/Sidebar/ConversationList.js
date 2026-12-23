import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { flushSync } from "react-dom";

import {
  SearchIcon,
  Settings2Icon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import UIContext from "../../context/UIContext";
import { groupChats } from "../../lib/chat/groupChats";

import ConversationItem from "./ConversationItem";
import ProjectIcon from "./ProjectIcon";
import ViewSwitch from "./ViewSwitch";

function ProjectHeader({ project, onEdit }) {
  return (
    <div className="flex items-center gap-2 pl-1">
      <ProjectIcon
        icon={project.icon}
        color={project.color}
        className="size-4.5 shrink-0"
      />

      <div className="min-w-0 flex-1">
        <h2
          dir="auto"
          title={project.name}
          className="truncate text-left text-sm font-semibold"
        >
          {project.name}
        </h2>

        <button
          type="button"
          title={project.instructions || undefined}
          onClick={onEdit}
          className="block max-w-full truncate rounded-sm text-left text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {project.instructions || "Add instructions"}
        </button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        title="Edit project"
        aria-label={`Edit project ${project.name}`}
        onClick={onEdit}
      >
        <Settings2Icon />
      </Button>
    </div>
  );
}

function emptyText(view, project) {
  if (view === "archive") {
    return project
      ? "No archived chats in this project."
      : "Nothing archived yet. Archive a chat to keep it here, out of your main list.";
  }

  return project
    ? "No chats in this project yet. Start one with New chat, or move one here from All chats."
    : "Your chats will be listed here.";
}

/*
 * project: list only its chats. Without one, all chats are listed.
 * view: "chats" or "archive".
 */
export default function ConversationList({
  chats: allChats,
  projects,
  project,
  onEditProject,
  view,
  onViewChange,
  activeChatId,
  openChatIds,
  answeringChatIds,
  loading,
  onSelectChat,
  onOpenBeside,
  onUpdateChat,
  onDeleteChat,
}) {
  const [searchText, setSearchText] = useState("");
  const searchRef = useRef(null);

  const { setAside } = useContext(UIContext);

  const isArchive = view === "archive";

  const { chats, archivedCount } = useMemo(() => {
    const inProject = project
      ? allChats.filter(
          (chat) => chat.projectId === project._id
        )
      : allChats;

    return {
      chats: inProject.filter(
        (chat) => Boolean(chat.archived) === isArchive
      ),
      archivedCount: inProject.filter((chat) => chat.archived)
        .length,
    };
  }, [allChats, project, isArchive]);

  const query = searchText.trim().toLowerCase();

  const groups = useMemo(() => {
    const found = query
      ? chats.filter((chat) =>
          (chat.title || "New Chat")
            .toLowerCase()
            .includes(query)
        )
      : chats;

    // A pin counts again once the chat is out of the archive.
    return groupChats(
      isArchive
        ? found.map((chat) => ({ ...chat, pinned: false }))
        : found
    );
  }, [chats, query, isArchive]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.shiftKey &&
        !event.altKey &&
        // The key itself, also on a Persian keyboard.
        event.code === "KeyK"
      ) {
        event.preventDefault();

        // A hidden sidebar takes focus only once it is open.
        flushSync(() => setAside("full"));
        searchRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () =>
      document.removeEventListener("keydown", handleKeyDown);
  }, [setAside]);

  return (
    <>
      <div className="flex shrink-0 flex-col gap-2 px-3 pt-0.5 pb-2">
        {project && (
          <ProjectHeader
            project={project}
            onEdit={onEditProject}
          />
        )}

        <ViewSwitch
          view={view}
          archivedCount={archivedCount}
          onChange={onViewChange}
        />

        <div className="relative">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />

          <input
            ref={searchRef}
            type="text"
            dir="auto"
            value={searchText}
            onChange={(event) =>
              setSearchText(event.target.value)
            }
            onKeyDown={(event) => {
              if (event.key === "Escape" && searchText) {
                event.preventDefault();
                setSearchText("");
              }
            }}
            placeholder={
              isArchive
                ? "Search archive (Ctrl+K)"
                : "Search titles (Ctrl+K)"
            }
            aria-label="Search chat titles"
            className="h-9 w-full rounded-lg border border-border bg-background px-8.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring"
          />

          {searchText && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="absolute top-1.5 right-1.5"
              title="Clear search"
              aria-label="Clear search"
              onClick={() => {
                setSearchText("");
                searchRef.current?.focus();
              }}
            >
              <XIcon />
            </Button>
          )}
        </div>
      </div>

      <nav
        // A new list each time, so that it slides in.
        key={view}
        aria-label={isArchive ? "Archived chats" : "Chat list"}
        data-view={view}
        className="view-list chat-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-4"
      >
        {loading ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">
            Loading chats…
          </p>
        ) : groups.length === 0 ? (
          <p
            dir="auto"
            className="px-3 py-6 text-sm wrap-anywhere text-muted-foreground"
          >
            {query
              ? `No title contains “${searchText.trim()}”.`
              : emptyText(view, project)}
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.name} className="pt-3">
              <h2 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
                {group.name}
              </h2>

              <ul className="flex list-none flex-col gap-px">
                {group.chats.map((chat) => (
                  <ConversationItem
                    key={chat._id}
                    chat={chat}
                    projects={projects}
                    showProject={!project}
                    active={chat._id === activeChatId}
                    open={openChatIds.includes(chat._id)}
                    answering={answeringChatIds.includes(chat._id)}
                    onSelect={onSelectChat}
                    onOpenBeside={onOpenBeside}
                    onUpdate={onUpdateChat}
                    onDelete={onDeleteChat}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </nav>
    </>
  );
}
