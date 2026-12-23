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
  font-family: 'Vazirmatn', 'Segoe UI', Tahoma, sans-serif;
  justify-content: center;
  align-items: center;
  background: var(--app-bg);
  color: var(--app-text);
  }

*,
*:after,
*:before {
  box-sizing: border-box;
  font-family: 'Vazirmatn', 'Segoe UI', Tahoma, sans-serif;
}

code,
code *,
pre,
kbd {
  font-family: 'Chivo Mono', 'Vazirmatn', Consolas, monospace;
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
  transition: left 0.2s ease;
}

/* On a narrow screen the sidebar covers the chat instead. */
@media (min-width: 768px) {
  .app-main[data-aside="true"] {
    left: 300px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-main {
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
