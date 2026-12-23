import { useContext } from "react";
import styled from "styled-components";

import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ResizeHandle } from "@/components/ui/resize-handle";

import UIContext, {
  SETTINGS_SIZE,
  clampSize,
} from "../../context/UIContext";

import ChatSettingsControl from "../AI/ChatSettingsControl";

import Select from "./Select";
import acts from "./acts";

const modes = [
  { value: "", label: "Default" },
  { value: "chat", label: "Chat" },
  { value: "coding", label: "Coding" },
  { value: "reasoning", label: "Reasoning" },
  { value: "creative", label: "Creative" },
];

const Body = styled.div`
  flex: 1;

  min-height: 0;

  display: flex;
  flex-direction: column;

  gap: 16px;

  padding: 16px 14px 24px;

  overflow-y: auto;

  scrollbar-width: thin;
  scrollbar-color: var(--app-line) transparent;
`;

const Field = styled.label`
  display: block;

  min-width: 0;

  ${Select} {
    max-width: none;
  }
`;

const FieldLabel = styled.span`
  display: block;

  margin-bottom: 5px;

  font-size: 0.75rem;

  color: var(--app-muted);
`;

const Prompt = styled.textarea`
  width: 100%;

  box-sizing: border-box;

  min-height: 120px;

  resize: vertical;

  border: 1px solid var(--app-line);

  border-radius: 7px;

  padding: 8px 10px;

  font-family: inherit;

  font-size: 0.78rem;

  line-height: 1.45;

  outline: none;

  background: var(--app-raised);

  color: var(--app-text);

  caret-color: var(--app-text);

  color-scheme: dark;

  &::placeholder {
    color: var(--app-muted);

    opacity: 1;
  }

  &:hover {
    border-color: var(--app-line-strong);
  }

  &:focus {
    border-color: var(--app-accent);

    box-shadow:
      0 0 0 1px
      rgba(242, 184, 75, 0.2);
  }
`;

const Toggle = styled.button`
  display: inline-flex;

  align-items: center;

  gap: 7px;

  border: 0;

  background: transparent;

  color: var(--app-text);

  padding: 4px 0;

  justify-content: space-between;

  width: 100%;

  cursor: pointer;

  font: inherit;

  user-select: none;

  &:hover {
    color: #ffffff;
  }

  &:focus-visible {
    outline: 2px solid var(--app-accent);
    outline-offset: 2px;
    border-radius: 6px;
  }
`;

const ToggleTrack = styled.span`
  position: relative;

  width: 30px;
  height: 17px;

  flex-shrink: 0;

  border-radius: 999px;

  background: ${({ $active }) =>
    $active
      ? "var(--app-accent)"
      : "var(--app-line-strong)"};

  box-shadow:
    inset 0 0 0 1px
    rgba(255, 255, 255, 0.08);

  transition:
    background 0.15s ease;
`;

const ToggleThumb = styled.span`
  position: absolute;

  top: 2px;

  left: ${({ $active }) =>
    $active ? "15px" : "2px"};

  width: 13px;
  height: 13px;

  border-radius: 50%;

  background: #ffffff;

  box-shadow:
    0 1px 3px
    rgba(0, 0, 0, 0.4);

  transition:
    left 0.15s ease;
`;

const ToggleLabel = styled.span`
  font-size: 0.8rem;

  color: var(--app-text-soft);

  white-space: nowrap;
`;

function BooleanControl({ label, value = false, onChange }) {
  return (
    <Toggle
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
    >
      <ToggleLabel>{label}</ToggleLabel>

      <ToggleTrack $active={value}>
        <ToggleThumb $active={value} />
      </ToggleTrack>
    </Toggle>
  );
}

function Options({ items }) {
  return items.map(({ value, label }) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
}

/*
 * The AI settings of the chat in use, on the right. It stays in the
 * page while closed, and keeps the generation settings of both chats:
 * they would start from the defaults again.
 */
export default function SettingsSidebar({
  panes,
  focused,
  isSplit,
}) {
  const {
    settingsOpen,
    setSettingsOpen,
    settingsWidth,
    updateLayout,
    closeDrawer,
  } = useContext(UIContext);

  const handleResize = (width, isDone) => {
    // Pulled almost shut, it closes.
    if (isDone && width < SETTINGS_SIZE.min / 2) {
      updateLayout({ settingsOpen: false });

      return;
    }

    const next = clampSize(width, SETTINGS_SIZE);

    // While dragging, only the style changes. That stays smooth.
    document.documentElement.style.setProperty(
      "--settings-width",
      `${next}px`
    );

    if (isDone) updateLayout({ settingsWidth: next });
  };

  return (
    <>
      {settingsOpen && (
        <div
          className="app-settings-backdrop"
          onClick={closeDrawer}
        />
      )}

      <aside
        aria-label="AI settings"
        inert={!settingsOpen}
        data-open={settingsOpen}
        className="app-settings"
      >
        <div className="chat-ui dark">
          <div className="flex h-14 items-center gap-2 border-b border-border pr-2 pl-3.5">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold">
                AI settings
              </h2>

              {isSplit && (
                <p
                  dir="auto"
                  className="truncate text-left text-xs text-muted-foreground"
                >
                  {focused.chat?.title || "New Chat"}
                </p>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Close AI settings"
              aria-label="Close AI settings"
              onClick={() => setSettingsOpen(false)}
            >
              <XIcon />
            </Button>
          </div>
        </div>

        <Body>
          <Field>
            <FieldLabel>System prompt</FieldLabel>

            <Prompt
              dir="auto"
              value={focused.systemPrompt}
              onChange={(event) =>
                focused.setSystemPrompt(event.target.value)
              }
              onBlur={focused.saveSystemPrompt}
              placeholder="Define the behavior, personality and instructions for this conversation..."
            />
          </Field>

          <Field>
            <FieldLabel>Mode</FieldLabel>

            <Select
              value={focused.AIstate.mode || ""}
              onChange={(event) =>
                focused.changeMode(event.target.value)
              }
            >
              <Options items={modes} />
            </Select>
          </Field>

          <Field>
            <FieldLabel>Act</FieldLabel>

            <Select
              value={focused.AIstate.act || ""}
              onChange={(event) =>
                focused.changeAct(event.target.value)
              }
            >
              <Options items={acts} />
            </Select>
          </Field>

          <div>
            <BooleanControl
              label="Thinking"
              value={focused.enableThinking}
              onChange={focused.changeThinking}
            />

            <BooleanControl
              label="Show reasoning"
              value={focused.showReasoning}
              onChange={focused.changeShowReasoning}
            />
          </div>

          {Object.values(panes).map((pane) => (
            <ChatSettingsControl
              key={pane.paneId}
              pane={pane}
              isShown={pane === focused}
            />
          ))}
        </Body>

        <ResizeHandle
          side="right"
          label="AI settings width"
          className="app-settings-handle"
          value={settingsWidth}
          min={SETTINGS_SIZE.min}
          max={SETTINGS_SIZE.max}
          onResize={handleResize}
          onStep={(change) =>
            updateLayout({
              settingsWidth: clampSize(
                clampSize(settingsWidth, SETTINGS_SIZE) + change,
                SETTINGS_SIZE
              ),
            })
          }
          onReset={() =>
            updateLayout({ settingsWidth: SETTINGS_SIZE.initial })
          }
        />
      </aside>
    </>
  );
}
