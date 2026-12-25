// import react from "react";
import { createGlobalStyle } from "styled-components";

const GlobalStyles = createGlobalStyle`

#root {
    --main-color:rgb(0,127,212);
    --main-active-color:#39f;
    --active-color:rgb(50,139,248);
    --active-primary-color:#f6d365;
    --active-secondary-color:#f6d365;
}

:root {
    color-scheme: dark;

    /* The colors of the app. Used by the chat screen, the
       sidebar and the settings. */
    --app-bg: #151831;
    --app-panel: #0f1122;
    --app-raised: #232746;
    --app-hover: #2c3158;
    --app-line: #2e3358;
    --app-line-strong: #4a5085;
    --app-text: #ecebf5;
    --app-text-soft: #cfd0e3;
    --app-muted: #a2a5c6;
    --app-accent: #f2b84b;
    --app-accent-soft: #f7d08a;

    /* The files are in fonts.css. */
    --app-font: 'Atkinson Hyperlegible Next', 'IRANSans', 'Vazirmatn',
      'Segoe UI', Tahoma, sans-serif;
    --app-font-code: 'JetBrains Mono', 'IRANSans', 'Vazirmatn',
      Consolas, monospace;

    /* The side panels. UIContext sets the widths that were
       dragged, on the html element. */
    --aside-width: 340px;
    --settings-width: 320px;
    --aside-full: max(240px, min(var(--aside-width), 36vw));
    --settings-full: max(260px, min(var(--settings-width), 30vw));
    --aside-slim: 56px;
    --panel-motion: 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
}


html,
body,
#root {
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
}

body{
  margin: 0;
  padding: 0;
  overflow: hidden;
  font-family: var(--app-font);
  justify-content: center;
  align-items: center;
  background: var(--app-bg);
  color: var(--app-text);
  }

*,
*:after,
*:before {
  box-sizing: border-box;
  font-family: var(--app-font);
}

/* Persian and Arabic are smaller here, and not bold. Without
   font-synthesis the browser would thicken them itself. */
.app-aside {
  --app-font: 'Atkinson Hyperlegible Next', 'IRANSans Sidebar',
    'Vazirmatn Sidebar', 'Segoe UI', Tahoma, sans-serif;
  font-synthesis: none;
}

code,
code *,
pre,
kbd {
  font-family: var(--app-font-code);
  /* Otherwise JetBrains Mono joins signs, such as != and =>. */
  font-variant-ligatures: none;
}

.app-main {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--app-bg);
  transition:
    left var(--panel-motion),
    right var(--panel-motion);
}

.app-aside,
.app-settings {
  position: fixed;
  top: 0;
  bottom: 0;
  z-index: 150;
  transition:
    width var(--panel-motion),
    transform var(--panel-motion);
}

/* On a narrow screen the panels cover the chat. */
.app-aside {
  --aside-full: min(348px, 90vw);

  left: 0;
  width: var(--aside-full);
}

.app-aside[data-size="hidden"] {
  transform: translateX(-100%);
}

.app-aside-panel {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: calc(var(--aside-full) - var(--aside-slim) - 1px);
  transition: opacity 0.2s;
}

.app-aside[data-size="slim"] .app-aside-panel {
  opacity: 0;
}

.app-settings {
  right: 0;
  width: min(360px, 90vw);
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--app-line);
  background: var(--app-panel);
}

.app-settings[data-open="false"] {
  transform: translateX(100%);
}

.app-settings-backdrop {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(0, 0, 0, 0.5);
}

@media (max-width: 1023px) {
  .app-settings-handle {
    display: none;
  }
}

@media (min-width: 768px) {
  .app-aside {
    --aside-full: max(240px, min(var(--aside-width), 36vw));
  }

  .app-aside[data-size="slim"] {
    width: var(--aside-slim);
  }

  .app-main[data-aside="full"] {
    left: var(--aside-full);
  }

  .app-main[data-aside="slim"] {
    left: var(--aside-slim);
  }
}

@media (min-width: 1024px) {
  .app-settings {
    width: var(--settings-full);
  }

  .app-main[data-settings="true"] {
    right: var(--settings-full);
  }

  .app-settings-backdrop {
    display: none;
  }
}

/* One chat, or two next to each other. */
.chat-panes {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
}

.chat-row {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

.chat-pane {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
}

.chat-tabs {
  display: none;
}

/* Too narrow for two: only the one in use shows, under tabs. The other
   keeps its size, and so its place in the messages. */
@container (max-width: 639px) {
  .chat-tabs {
    display: block;
  }

  .chat-panes[data-split="true"] .chat-pane {
    position: absolute;
    inset: 0;
  }

  .chat-pane[data-focused="false"] {
    visibility: hidden;
  }

  .chat-split-handle {
    display: none;
  }
}

@container (min-width: 640px) {
  .chat-panes[data-split="true"] .chat-pane:first-child {
    flex: 0 0 clamp(300px, calc(var(--split, 0.5) * 100%), calc(100% - 300px));
  }

  .chat-pane + .chat-pane {
    border-left: 1px solid var(--app-line);
  }

  .chat-pane + .chat-pane .show-sidebar {
    display: none;
  }

  /* The chat that the sidebar and the AI settings act on. */
  .chat-panes[data-split="true"] .chat-pane[data-focused="true"]::before {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    z-index: 1;
    height: 2px;
    background: var(--app-accent);
    pointer-events: none;
  }
}

.resize-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  width: 9px;
  cursor: col-resize;
  touch-action: none;
  outline: none;
}

.resize-handle[data-side="left"] {
  right: -4px;
}

.resize-handle[data-side="right"] {
  left: -5px;
}

.resize-handle::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 3px;
  width: 3px;
  background: var(--app-accent);
  opacity: 0;
  transition: opacity 0.15s;
}

.resize-handle:hover::after {
  opacity: 0.6;
  transition-delay: 0.1s;
}

.resize-handle:focus-visible::after,
.resize-handle:active::after {
  opacity: 1;
}

/* The edge stays under the pointer. Only the snap to icons moves
   on its own. */
html[data-resizing] {
  cursor: col-resize;
  user-select: none;
}

html[data-resizing] .app-aside[data-size="full"],
html[data-resizing] .app-main:not([data-aside="slim"]),
html[data-resizing] .app-settings {
  transition: none;
}

html:not([data-layout-ready]) .app-main,
html:not([data-layout-ready]) .app-aside,
html:not([data-layout-ready]) .app-aside-panel,
html:not([data-layout-ready]) .app-settings {
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .app-main,
  .app-aside,
  .app-aside-panel,
  .app-settings {
    transition: none;
  }
}

.flex.fill {
  height: 100%;
}

.flex.center {
  justify-content: center;
}

.scroll-customized::-webkit-scrollbar-track {
    -webkit-box-shadow: inset 0 0 6px rgba(0, 0, 0, 0.3);
    background: linear-gradient(320deg, #11e7df 0%, #39f 50%, #b490ca 100%);
  }

  .scroll-customized::-webkit-scrollbar {
    width: 10px;
    background-color: #f5f5f5;
  }

  .scroll-customized::-webkit-scrollbar-thumb {
    background-color: #0ae;

    background-image: -webkit-gradient(
      linear,
      0 0,
      0 100%,
      color-stop(0.5, rgba(255, 255, 255, 0.2)),
      color-stop(0.5, transparent),
      to(transparent)
    );
  }

  .error-message{
    color:orange;
    font-weight: 700;
    padding-left:5px;
  }
`;

export default GlobalStyles;
