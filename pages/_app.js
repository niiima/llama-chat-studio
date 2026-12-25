import React from "react";
import "../styles/fonts.css";
import "../styles/tailwind.css";
import "../styles/leva.css";
import { ChatProvider } from "../context/ChatContext";
import { UIContextProvider } from "../context/UIContext";
import { ThemeProvider } from "styled-components";
import theme from "../styles/theme";
import GlobalStyles from "../styles/GlobalStyles";

export default function MyApp({ Component, pageProps }) {
  return (
    <React.StrictMode>
      {" "}
      <ThemeProvider theme={theme}>
        <GlobalStyles />
        <UIContextProvider>
          <ChatProvider>
            <Component {...pageProps} />
          </ChatProvider>
        </UIContextProvider>
      </ThemeProvider>
    </React.StrictMode>
  );
}
