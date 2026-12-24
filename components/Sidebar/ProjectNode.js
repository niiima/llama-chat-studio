import { useEffect, useId, useRef } from "react";

import {
  ChevronRightIcon,
  Settings2Icon,
  SquarePenIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import { PROJECT_COLORS } from "../../lib/projects/projectOptions";

import ProjectIcon from "./ProjectIcon";

/*
 * A project in the chat list, with its chats under it.
 *
 * holdsActive, holdsAnswering: one of its chats is in use, or is
 * being answered. Shown while it is closed.
 * children: the list items of its chats.
 */
export default function ProjectNode({
  project,
  count,
  selected,
  expanded,
  holdsActive,
  holdsAnswering,
  emptyText,
  onToggle,
  onSelect,
  onNewChat,
  onEdit,
  children,
}) {
  const listId = useId();
  const rowRef = useRef(null);

  // Also when it is picked in the column of icons.
  useEffect(() => {
    if (selected) rowRef.current.scrollIntoView({ block: "nearest" });
  }, [selected]);

  return (
    <li
      style={{
        "--project-color":
          PROJECT_COLORS[project.color] || "var(--app-accent)",
      }}
    >
      <div
        ref={rowRef}
        data-selected={selected}
        className="group/project flex min-h-9 items-center rounded-lg hover:bg-muted/60 data-[selected=true]:bg-[color-mix(in_srgb,var(--project-color)_16%,transparent)] data-[selected=true]:shadow-[inset_3px_0_0_var(--project-color)]"
      >
        <button
          type="button"
          title={expanded ? "Close project" : "Open project"}
          aria-label={`${expanded ? "Close" : "Open"} ${project.name}`}
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          onClick={onToggle}
          className="ml-1 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRightIcon
            className={`size-3.5 transition-transform motion-reduce:transition-none ${expanded ? "rotate-90" : ""}`}
          />
        </button>

        <button
          type="button"
          title={project.name}
          aria-current={selected ? "true" : undefined}
          onClick={onSelect}
          className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg pr-2.5 pl-1 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring group-data-[selected=true]/project:font-semibold"
        >
          <ProjectIcon
            icon={project.icon}
            color={project.color}
            className="size-4 shrink-0"
          />

          <span dir="auto" className="min-w-0 flex-1 truncate text-left">
            {project.name}
          </span>

          {!expanded && holdsAnswering && (
            <span
              role="img"
              aria-label="A chat is being answered"
              className="size-2 shrink-0 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
            />
          )}

          {!expanded && holdsActive && (
            <span
              role="img"
              aria-label="Holds the open chat"
              className="size-1.5 shrink-0 rounded-full bg-[var(--project-color)]"
            />
          )}

          <span className="shrink-0 text-xs font-normal text-muted-foreground group-hover/project:hidden">
            {count}
          </span>
        </button>

        {/* Always there on a touch screen, which has no hover. */}
        <div className="flex w-0 shrink-0 items-center overflow-hidden group-focus-within/project:w-auto group-focus-within/project:overflow-visible group-focus-within/project:pr-1 group-hover/project:w-auto group-hover/project:overflow-visible group-hover/project:pr-1 pointer-coarse:w-auto pointer-coarse:pr-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="New chat in this project"
            aria-label={`New chat in ${project.name}`}
            onClick={onNewChat}
          >
            <SquarePenIcon />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            title="Edit project"
            aria-label={`Edit project ${project.name}`}
            onClick={onEdit}
          >
            <Settings2Icon />
          </Button>
        </div>
      </div>

      {expanded && (
        <div
          id={listId}
          className="mt-px ml-4 border-l border-[color-mix(in_srgb,var(--project-color)_45%,transparent)] pl-1.5"
        >
          {selected && (
            <button
              type="button"
              title={project.instructions || undefined}
              onClick={onEdit}
              className="block max-w-full truncate rounded-sm px-2.5 py-1 text-left text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {project.instructions || "Add instructions"}
            </button>
          )}

          {count > 0 ? (
            <ul className="flex list-none flex-col gap-px">
              {children}
            </ul>
          ) : (
            <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
              {emptyText}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
