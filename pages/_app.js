// import "../styles/styles.scss";
import React from "react";
import "../styles/tailwind.css";
import "../styles/leva.css";
import { ChatProvider } from "../context/ChatContext";
import { UIContextProvider } from "../context/UIContext";
import { AuthProvider } from "../context/AuthContext";
import { ThemeProvider } from "styled-components";
import theme from "../styles/theme";
import GlobalStyles from "../styles/GlobalStyles";

export default function MyApp({ Component, pageProps }) {
  return (
    <React.StrictMode>
      {" "}
      <ThemeProvider theme={theme}>
        <GlobalStyles />
        <AuthProvider>
          <UIContextProvider>
            <ChatProvider>
              <Component {...pageProps} />
            </ChatProvider>
          </UIContextProvider>
        </AuthProvider>
      </ThemeProvider>
    </React.StrictMode>
  );
}
