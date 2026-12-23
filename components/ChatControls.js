import React, { useState } from "react";
import styled from "styled-components";

import {
  FiChevronDown,
  FiChevronUp,
  FiSettings,
  FiCpu,
  FiUser,
  FiSliders,
} from "react-icons/fi";

import ChatSettingsControl from "./AI/ChatSettingsControl";

const Wrapper = styled.div`
  width: 100%;
  flex-shrink: 0;

  border-top: 1px solid var(--app-line);

  background: var(--app-panel);

  backdrop-filter: blur(12px);

  color: var(--app-text);
`;

const Toolbar = styled.div`
  min-height: 46px;

  display: flex;
  align-items: center;

  gap: 7px;

  padding: 5px 10px;

  overflow-x: auto;

  color: var(--app-text);
`;

const Control = styled.div`
  display: flex;
  align-items: center;

  gap: 5px;

  min-width: 0;

  color: var(--app-text);
`;

const Label = styled.span`
  font-size: 0.66rem;

  color: var(--app-muted);

  white-space: nowrap;
`;

const SelectWrapper = styled.div`
  position: relative;

  display: inline-flex;
  align-items: center;

  min-width: 0;

  color: var(--app-text);

  svg {
    position: absolute;

    right: 6px;

    pointer-events: none;

    color: var(--app-muted);

    opacity: 1;
  }
`;

const Select = styled.select`
  appearance: none;

  border: 1px solid var(--app-line);

  border-radius: 7px;

  background: var(--app-raised);

  color: var(--app-text);

  padding: 6px 25px 6px 8px;

  font-size: 0.75rem;

  outline: none;

  cursor: pointer;

  width: 100%;
  max-width: 220px;

  text-overflow: ellipsis;

  color-scheme: dark;

  &:hover {
    border-color: var(--app-line-strong);

    background: var(--app-hover);
  }

  &:focus {
    border-color: var(--app-accent);

    box-shadow: 0 0 0 1px rgba(242, 184, 75, 0.2);
  }

  option {
    background: var(--app-raised);

    color: var(--app-text);
  }
`;

const IconButton = styled.button`
  width: 32px;
  height: 32px;

  flex-shrink: 0;

  display: inline-flex;

  align-items: center;
  justify-content: center;

  gap: 3px;

  border-radius: 7px;

  border: 1px solid
    ${({ $active }) =>
      $active
        ? "var(--app-accent)"
        : "var(--app-line)"};

  background: ${({ $active }) =>
    $active
      ? "rgba(242, 184, 75, 0.12)"
      : "var(--app-raised)"};

  color: var(--app-text);

  cursor: pointer;

  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--app-hover);

    border-color: var(--app-line-strong);

    color: #ffffff;
  }

  svg {
    color: currentColor;
  }
`;

const Spacer = styled.div`
  flex: 1;

  min-width: 5px;
`;

const SettingsPanel = styled.div`
  overflow: hidden;

  max-height: ${({ $open }) =>
    $open ? "900px" : "0px"};

  opacity: ${({ $open }) =>
    $open ? 1 : 0};

  transition:
    max-height 0.25s ease,
    opacity 0.18s ease;

  border-top: ${({ $open }) =>
    $open
      ? "1px solid var(--app-line)"
      : "none"};

  background: var(--app-panel);

  color: var(--app-text);
`;

const SettingsInner = styled.div`
  padding: 10px 10px 14px;

  color: var(--app-text);
`;

const SettingsTitle = styled.div`
  display: flex;

  align-items: center;

  gap: 6px;

  margin-bottom: 8px;

  font-size: 0.72rem;

  font-weight: 600;

  color: var(--app-text-soft);

  svg {
    color: var(--app-muted);
  }
`;

const Prompt = styled.textarea`
  width: 100%;

  box-sizing: border-box;

  min-height: 70px;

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

const Field = styled.div`
  min-width: 0;

  color: var(--app-text);
`;

const FieldLabel = styled.div`
  font-size: 0.65rem;

  color: var(--app-muted);

  margin-bottom: 3px;
`;

const Toggle = styled.button`
  display: inline-flex;

  align-items: center;

  gap: 7px;

  border: 0;

  background: transparent;

  color: var(--app-text);

  padding: 3px 0;

  cursor: pointer;

  font: inherit;

  user-select: none;

  &:hover {
    color: #ffffff;
  }

  &:disabled {
    cursor: not-allowed;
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
  font-size: 0.72rem;

  color: var(--app-text-soft);

  white-space: nowrap;
`;

// function BooleanControl({
//   label,
//   value = false,
//   onChange,
//   disabled = false,
// }) {
//   const handleClick = () => {
//     if (typeof onChange !== "function") {
//       return;
//     }

//     onChange(!value);
//   };

//   return (
//     <Toggle
//       type="button"
//       disabled={disabled || typeof onChange !== "function"}
//       onClick={handleClick}
//       style={{
//         opacity:
//           disabled || typeof onChange !== "function"
//             ? 0.4
//             : 1,
//         cursor:
//           disabled || typeof onChange !== "function"
//             ? "not-allowed"
//             : "pointer",
//       }}
//     >
//       <ToggleTrack $active={value}>
//         <ToggleThumb $active={value} />
//       </ToggleTrack>

//       <ToggleLabel>
//         {label}
//       </ToggleLabel>
//     </Toggle>
//   );
// }

function BooleanControl({
  label,
  value = false,  
  onChange,
  disabled = false,
}) {
  const handleClick = () => {
    // console.log(`[BooleanControl] ${label}:`, {
    //   value,
    //   hasOnChange: typeof onChange === "function",
    //   disabled,
    // });

    if (disabled || typeof onChange !== "function") {
      return;
    }

    onChange(!value);
  };

  return (
    <Toggle
      type="button"
      disabled={disabled}
      onClick={handleClick}
    >
      <ToggleTrack $active={value}>
        <ToggleThumb $active={value} />
      </ToggleTrack>

      <ToggleLabel>{label}</ToggleLabel>
    </Toggle>
  );
}

export default function ChatControls({
  engines,
  activeEngine,
  onEngineChange,
  systemPrompt,
  onSystemPromptChange,
  onSystemPromptBlur,
  mode,
  act,
  onModeChange,
  onActChange,

  enableThinking,
  showReasoning,
  onThinkingChange,
  onShowReasoningChange,
}) {
  const [
    settingsOpen,
    setSettingsOpen,
  ] = useState(false);

  return (
    <Wrapper>
      {/* Compact controls */}
      <Toolbar>
        {/* MODEL */}
        <Control>
          <FiCpu
            size={14}
            opacity={0.55}
          />

          <Label>Model</Label>

          <SelectWrapper>
            <Select
              value={
                activeEngine?.key || ""
              }
              onChange={(event) =>
                onEngineChange(
                  event.target.value
                )
              }
            >
              {engines.map(
                (engine) => (
                  <option
                    key={engine.key}
                    value={engine.key}
                  >
                    {engine.name ||
                      engine.key}
                  </option>
                )
              )}
            </Select>

            <FiChevronDown
              size={12}
            />
          </SelectWrapper>
        </Control>

        {/* ACT */}
        <Control>
          <FiUser
            size={14}
            opacity={0.55}
          />

          <SelectWrapper>
            <Select
              value={act || ""}
              onChange={(event) =>
                onActChange(
                  event.target.value
                )
              }
            >
              <option value="">
                Default Act
              </option>

              <option value="coder">
                Coding Assistant
              </option>

              <option value="developer">
                Senior Developer
              </option>

              <option value="assistant">
                General Assistant
              </option>

              <option value="creative">
                Creative Assistant
              </option>
            </Select>

            <FiChevronDown
              size={12}
            />
          </SelectWrapper>
        </Control>

        <Spacer />

        {/* SETTINGS */}
        <IconButton
          type="button"
          $active={settingsOpen}
          title={
            settingsOpen
              ? "Hide AI settings"
              : "Show AI settings"
          }
          onClick={() =>
            setSettingsOpen(
              (previous) =>
                !previous
            )
          }
        >
          <FiSliders size={16} />

          {settingsOpen ? (
            <FiChevronUp
              size={11}
            />
          ) : (
            <FiChevronDown
              size={11}
            />
          )}
        </IconButton>
      </Toolbar>

      {/* EXPANDABLE SETTINGS */}
      <SettingsPanel
        $open={settingsOpen}
      >
        <SettingsInner>
          <SettingsTitle>
            <FiSettings size={13} />

            <span>
              AI Settings
            </span>
          </SettingsTitle>

          {/* SYSTEM PROMPT */}
          <Field>
            <FieldLabel>
              System Prompt
            </FieldLabel>

            <Prompt
              dir="auto"
              value={
                systemPrompt || ""
              }
              onChange={(event) =>
                onSystemPromptChange(
                  event.target.value
                )
              }
              onBlur={
                onSystemPromptBlur
              }
              placeholder="Define the behavior, personality and instructions for this conversation..."
            />
          </Field>

          {/* MODE + ACT */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
              marginTop: 8,
              marginBottom: 10,
            }}
          >
            <Field>
              <FieldLabel>
                Mode
              </FieldLabel>

              <Select
                style={{
                  width: "100%",
                  maxWidth: "none",
                }}
                value={mode || ""}
                onChange={(event) =>
                  onModeChange(event.target.value)
                }
              >
                <option value="">
                  Default
                </option>
                <option value="chat">
                  Chat
                </option>
                <option value="coding">
                  Coding
                </option>
                <option value="reasoning">
                  Reasoning
                </option>
                <option value="creative">
                  Creative
                </option>
              </Select>
            </Field>

            <Field>
              <FieldLabel>
                Act
              </FieldLabel>

              <Select
                style={{
                  width: "100%",
                  maxWidth: "none",
                }}
                value={act || ""}
                onChange={(event) =>
                  onActChange(event.target.value)
                }
              >
                <option value="">
                  Default
                </option>
                <option value="coder">
                  Coding Assistant
                </option>
                <option value="developer">
                  Senior Developer
                </option>
                <option value="assistant">
                  General Assistant
                </option>
                <option value="creative">
                  Creative Assistant
                </option>
              </Select>
            </Field>
          </div>

          {/* THINKING */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 18,
              marginBottom: 10,
              flexWrap: "wrap",
            }}
          >
            <BooleanControl
              label="Thinking"
              value={enableThinking}
              onChange={onThinkingChange}
            />

            <BooleanControl
              label="Show reasoning"
              value={showReasoning}
              onChange={onShowReasoningChange}
            />
          </div>

          {/* EXISTING LEVA CONTROL */}
          <ChatSettingsControl />

        </SettingsInner>
      </SettingsPanel>
    </Wrapper>
  );
}