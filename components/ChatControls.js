import { useContext } from "react";
import styled from "styled-components";

import {
  FiChevronDown,
  FiCpu,
  FiSliders,
  FiUser,
} from "react-icons/fi";

import UIContext from "../context/UIContext";

import Select from "./Settings/Select";
import acts from "./Settings/acts";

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

export default function ChatControls({
  engines,
  activeEngine,
  onEngineChange,
  act,
  onActChange,
}) {
  const { settingsOpen, setSettingsOpen } =
    useContext(UIContext);

  const settingsLabel = settingsOpen
    ? "Hide AI settings"
    : "Show AI settings";

  return (
    <Wrapper>
      <Toolbar>
        <Control>
          <FiCpu size={14} opacity={0.55} />

          <Label>Model</Label>

          <SelectWrapper>
            <Select
              aria-label="Model"
              value={activeEngine?.key || ""}
              onChange={(event) =>
                onEngineChange(event.target.value)
              }
            >
              {engines.map((engine) => (
                <option key={engine.key} value={engine.key}>
                  {engine.name || engine.key}
                </option>
              ))}
            </Select>

            <FiChevronDown size={12} />
          </SelectWrapper>
        </Control>

        <Control>
          <FiUser size={14} opacity={0.55} />

          <SelectWrapper>
            <Select
              aria-label="Act"
              value={act || ""}
              onChange={(event) =>
                onActChange(event.target.value)
              }
            >
              {acts.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>

            <FiChevronDown size={12} />
          </SelectWrapper>
        </Control>

        <Spacer />

        <IconButton
          type="button"
          $active={settingsOpen}
          aria-expanded={settingsOpen}
          aria-label={settingsLabel}
          title={settingsLabel}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <FiSliders size={16} />
        </IconButton>
      </Toolbar>
    </Wrapper>
  );
}
