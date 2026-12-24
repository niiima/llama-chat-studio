import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { flushSync } from "react-dom";

import {
  FolderPlusIcon,
  SearchIcon,
  SquarePenIcon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import UIContext from "../../context/UIContext";
import useMessageSearch from "../../hooks/useMessageSearch";
import { searchPattern } from "../../lib/chat/searchPattern";
import { projectTree } from "../../lib/chat/projectTree";

import ConversationItem from "./ConversationItem";
import ProjectNode from "./ProjectNode";
import ViewSwitch from "./ViewSwitch";

function emptyText(view) {
  return view === "archive"
    ? "Nothing archived yet. Archive a chat to keep it here, out of your main list."
    : "Your chats will be listed here.";
}

function SectionHeader({ id, title, label, Icon, onClick }) {
  return (
    <div id={id} className="flex h-8 items-center pt-2 pr-1 pl-2.5">
      <h2 className="min-w-0 flex-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>

      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        title={label}
        aria-label={label}
        onClick={onClick}
      >
        <Icon />
      </Button>
    </div>
  );
}

/*
 * The projects, each with its chats, then the chats without one.
 *
 * tree: which project is selected and which are open, see
 * useProjectTree.
 * view: "chats" or "archive".
 */
export default function ConversationList({
  chats: allChats,
  projects,
  tree,
  onSelectProject,
  onNewChat,
  onNewProject,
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

  const { chats, others, archivedCount } = useMemo(
    () => ({
      chats: allChats.filter(
        (chat) => Boolean(chat.archived) === isArchive
      ),
      // In the other view.
      others: allChats.filter(
        (chat) => Boolean(chat.archived) !== isArchive
      ),
      archivedCount: allChats.filter((chat) => chat.archived)
        .length,
    }),
    [allChats, isArchive]
  );

  const query = searchText.trim();

  const { hits, status } = useMessageSearch(query);

  // By title at once, and by message as soon as those are searched.
  const isFound = useMemo(() => {
    const pattern = new RegExp(searchPattern(query), "iu");

    return (chat) =>
      pattern.test(chat.title || "New Chat") || hits.has(chat._id);
  }, [query, hits]);

  const otherCount = query ? others.filter(isFound).length : 0;

  const { branches, groups } = useMemo(() => {
    const found = query ? chats.filter(isFound) : chats;

    // A pin counts again once the chat is out of the archive.
    return projectTree(
      isArchive
        ? found.map((chat) => ({ ...chat, pinned: false }))
        : found,
      projects,
      { isFiltered: isArchive || Boolean(query) }
    );
  }, [chats, projects, query, isFound, isArchive]);

  const isEmpty = branches.length === 0 && groups.length === 0;

  const renderChat = (chat) => (
    <ConversationItem
      key={chat._id}
      chat={chat}
      hit={hits.get(chat._id)}
      projects={projects}
      active={chat._id === activeChatId}
      open={openChatIds.includes(chat._id)}
      answering={answeringChatIds.includes(chat._id)}
      onSelect={onSelectChat}
      onOpenBeside={onOpenBeside}
      onUpdate={onUpdateChat}
      onDelete={onDeleteChat}
    />
  );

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
                : "Search chats (Ctrl+K)"
            }
            aria-label="Search titles and messages"
            maxLength={200}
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
        ) : isEmpty && (query || isArchive) ? (
          <p
            dir="auto"
            className="px-3 py-6 text-sm wrap-anywhere text-muted-foreground"
          >
            {!query
              ? emptyText(view)
              : status === "searching"
                ? "Searching the messages…"
                : status === "failed"
                  ? `No title contains “${query}”.`
                  : `Nothing found for “${query}”.`}
          </p>
        ) : (
          <>
            {branches.length > 0 && (
              <section>
                <SectionHeader
                  title="Projects"
                  label="New project"
                  Icon={FolderPlusIcon}
                  onClick={onNewProject}
                />

                <ul className="flex list-none flex-col gap-px">
                  {branches.map(({ project, chats: members }) => {
                    // A search shows what it found.
                    const expanded =
                      Boolean(query) ||
                      tree.expandedIds.has(project._id);
                    const selected = tree.selectedId === project._id;

                    return (
                      <ProjectNode
                        key={project._id}
                        project={project}
                        count={members.length}
                        selected={selected}
                        expanded={expanded}
                        holdsActive={members.some(
                          (chat) => chat._id === activeChatId
                        )}
                        holdsAnswering={members.some((chat) =>
                          answeringChatIds.includes(chat._id)
                        )}
                        emptyText="No chats in this project yet."
                        onToggle={() =>
                          tree.setExpanded(project._id, !expanded)
                        }
                        onSelect={() => {
                          // A second click closes it.
                          if (selected && expanded) {
                            tree.setExpanded(project._id, false);
                          } else {
                            onSelectProject(project._id);
                          }
                        }}
                        onNewChat={() => onNewChat(project._id)}
                        onEdit={() => onEditProject(project)}
                      >
                        {members.map(renderChat)}
                      </ProjectNode>
                    );
                  })}
                </ul>
              </section>
            )}

            <section>
              <SectionHeader
                id="loose-chats"
                title="Chats"
                label="New chat without a project"
                Icon={SquarePenIcon}
                onClick={() => onNewChat(null)}
              />

              {groups.length === 0 && (
                <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
                  {query || isArchive
                    ? "None without a project."
                    : branches.length > 0
                      ? "Chats without a project are listed here."
                      : emptyText(view)}
                </p>
              )}

              {groups.map((group) => (
                <section key={group.name} className="pt-1.5">
                  <h3 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">
                    {group.name}
                  </h3>

                  <ul className="flex list-none flex-col gap-px">
                    {group.chats.map(renderChat)}
                  </ul>
                </section>
              ))}
            </section>
          </>
        )}

        {status === "failed" && (
          <p
            role="alert"
            className="px-2.5 pt-3 text-xs text-destructive"
          >
            The messages could not be searched, only the titles.
          </p>
        )}

        {otherCount > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-3 text-muted-foreground"
            onClick={() =>
              onViewChange(isArchive ? "chats" : "archive")
            }
          >
            {otherCount} more in{" "}
            {isArchive ? "your chats" : "the archive"}
          </Button>
        )}
      </nav>
    </>
  );
}
