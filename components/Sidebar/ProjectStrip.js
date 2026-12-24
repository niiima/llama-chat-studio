import { useContext } from "react";

import {
  ArchiveIcon,
  ChevronsRightIcon,
  FolderPlusIcon,
  MessagesSquareIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  SquarePenIcon,
} from "lucide-react";

import UIContext from "../../context/UIContext";

import { PROJECT_COLORS } from "../../lib/projects/projectOptions";

import ProjectIcon from "./ProjectIcon";

function StripButton({
  label,
  selected,
  className = "",
  children,
  ...props
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-current={selected ? "true" : undefined}
      className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-[var(--app-accent-soft)] aria-[current=true]:bg-[var(--app-hover)] aria-[current=true]:text-foreground [&_svg]:size-4.5 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/*
 * The column of small icons: new chat, new project, the projects and
 * the AI settings. In the slim size it is the whole sidebar.
 */
export default function ProjectStrip({
  projects,
  selectedProjectId,
  view,
  onSelect,
  onViewChange,
  onNewChat,
  onNewProject,
  onSettings,
}) {
  const { aside, setAside, settingsOpen, setSettingsOpen } =
    useContext(UIContext);

  const isSlim = aside === "slim";

  // The icons alone cannot show the chats, so the list opens.
  const open = (projectId, nextView) => {
    onSelect(projectId);

    // The chats without a project are below the projects.
    if (!projectId) {
      document
        .getElementById("loose-chats")
        ?.scrollIntoView({ block: "nearest" });
    }

    if (isSlim) {
      onViewChange(nextView);
      setAside("full");
    }
  };

  const isArchive = isSlim && view === "archive";

  return (
    <>
      <div className="flex shrink-0 flex-col items-center gap-1 border-b border-border pb-2">
        <StripButton
          label="New chat"
          className="text-[var(--app-accent)] hover:text-[var(--app-accent-soft)]"
          onClick={() => onNewChat()}
        >
          <SquarePenIcon />
        </StripButton>

        <StripButton label="New project" onClick={onNewProject}>
          <FolderPlusIcon />
        </StripButton>
      </div>

      <nav
        aria-label="Projects"
        className="chat-scroll flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-2"
      >
        <StripButton
          label="Chats without a project"
          selected={!selectedProjectId && !isArchive}
          onClick={() => open(null, "chats")}
        >
          <MessagesSquareIcon />
        </StripButton>

        {projects.map((project) => (
          <StripButton
            key={project._id}
            label={project.name}
            selected={
              project._id === selectedProjectId && !isArchive
            }
            onClick={() => open(project._id, "chats")}
            style={
              project._id === selectedProjectId && !isArchive
                ? {
                    background: `color-mix(in srgb, ${PROJECT_COLORS[project.color]} 22%, transparent)`,
                    boxShadow: `inset 0 0 0 1px ${PROJECT_COLORS[project.color]}`,
                  }
                : undefined
            }
          >
            <ProjectIcon
              icon={project.icon}
              color={project.color}
              className="size-4.5"
            />
          </StripButton>
        ))}
      </nav>

      <div className="flex shrink-0 flex-col items-center gap-1 border-t border-border py-2">
        {/* In the full size, the switch above the chats does this. */}
        {isSlim && (
          <StripButton
            label="Archive"
            selected={isArchive}
            onClick={() => open(null, "archive")}
          >
            <ArchiveIcon />
          </StripButton>
        )}

        <StripButton label="Settings" onClick={onSettings}>
          <SettingsIcon />
        </StripButton>

        <StripButton
          label="AI settings"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <SlidersHorizontalIcon />
        </StripButton>

        {isSlim && (
          <StripButton
            label="Expand sidebar"
            onClick={() => setAside("full")}
          >
            <ChevronsRightIcon />
          </StripButton>
        )}
      </div>
    </>
  );
}
