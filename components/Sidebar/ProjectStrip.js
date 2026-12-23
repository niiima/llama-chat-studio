import { MessagesSquareIcon, PlusIcon } from "lucide-react";

import ProjectIcon from "./ProjectIcon";

function StripButton({ label, selected, onClick, children }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-current={selected ? "true" : undefined}
      onClick={onClick}
      className="flex size-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring aria-[current=true]:bg-[var(--app-hover)] aria-[current=true]:text-foreground"
    >
      {children}
    </button>
  );
}

// The narrow row of icons that switches between projects.
export default function ProjectStrip({
  projects,
  selectedProjectId,
  onSelect,
  onCreate,
}) {
  return (
    <nav
      aria-label="Projects"
      className="chat-scroll flex w-14 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-border bg-background px-1 py-2"
    >
      <StripButton
        label="All chats"
        selected={!selectedProjectId}
        onClick={() => onSelect(null)}
      >
        <MessagesSquareIcon className="size-5" />
      </StripButton>

      {projects.map((project) => (
        <StripButton
          key={project._id}
          label={project.name}
          selected={project._id === selectedProjectId}
          onClick={() => onSelect(project._id)}
        >
          <ProjectIcon
            icon={project.icon}
            color={project.color}
            className="size-5"
          />
        </StripButton>
      ))}

      <StripButton label="New project" onClick={onCreate}>
        <PlusIcon className="size-5" />
      </StripButton>
    </nav>
  );
}
