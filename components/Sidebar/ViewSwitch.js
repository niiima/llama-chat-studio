// Drawn here because its lid opens when the archive is shown.
function ArchiveBox() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="view-switch-icon"
    >
      <rect
        className="view-switch-lid"
        x="2"
        y="3"
        width="20"
        height="5"
        rx="1"
      />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  );
}

// Its lines are written when the chats are shown.
function ChatBubble() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="view-switch-icon"
    >
      <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <path className="view-switch-line" pathLength="1" d="M8 8h8" />
      <path className="view-switch-line" pathLength="1" d="M8 12h5" />
    </svg>
  );
}

const VIEWS = [
  { id: "chats", label: "Chats", Icon: ChatBubble },
  { id: "archive", label: "Archive", Icon: ArchiveBox },
];

export default function ViewSwitch({
  view,
  archivedCount,
  onChange,
}) {
  return (
    <div
      role="group"
      aria-label="Show"
      data-view={view}
      className="view-switch"
    >
      <span className="view-switch-thumb" aria-hidden="true" />

      {VIEWS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onChange(id)}
        >
          <Icon />
          {label}

          {id === "archive" && archivedCount > 0 && (
            <span className="view-switch-count">
              {archivedCount}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
