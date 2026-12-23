import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { flushSync } from "react-dom";

import {
  PlusIcon,
  SearchIcon,
  Settings2Icon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import UIContext from "../../context/UIContext";
import { groupChats } from "../../lib/chat/groupChats";

import ConversationItem from "./ConversationItem";
import ProjectIcon from "./ProjectIcon";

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

// project: list only its chats. Without one, all chats are listed.
export default function ConversationList({
  chats: allChats,
  projects,
  project,
  onEditProject,
  activeChatId,
  answeringChatId,
  loading,
  onNewChat,
  onSelectChat,
  onUpdateChat,
  onDeleteChat,
}) {
  const [searchText, setSearchText] = useState("");
  const searchRef = useRef(null);

  const { setAsideExpanded } = useContext(UIContext);

  const chats = useMemo(
    () =>
      project
        ? allChats.filter(
            (chat) => chat.projectId === project._id
          )
        : allChats,
    [allChats, project]
  );

  const query = searchText.trim().toLowerCase();

  const groups = useMemo(() => {
    const found = query
      ? chats.filter((chat) =>
          (chat.title || "New Chat")
            .toLowerCase()
            .includes(query)
        )
      : chats;

    return groupChats(found);
  }, [chats, query]);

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
        flushSync(() => setAsideExpanded(true));
        searchRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () =>
      document.removeEventListener("keydown", handleKeyDown);
  }, [setAsideExpanded]);

  return (
    <>
      <div className="flex shrink-0 flex-col gap-2 px-3 pt-1 pb-2">
        {project && (
          <ProjectHeader
            project={project}
            onEdit={onEditProject}
          />
        )}

        <Button
          type="button"
          size="lg"
          className="w-full font-semibold"
          onClick={onNewChat}
        >
          <PlusIcon />
          New chat
        </Button>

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
            placeholder="Search titles (Ctrl+K)"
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
        aria-label="Chat list"
        className="chat-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-4"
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
              : project
                ? "No chats in this project yet. Start one with New chat, or move one here from All chats."
                : "Your chats will be listed here."}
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
                    answering={chat._id === answeringChatId}
                    onSelect={onSelectChat}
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
