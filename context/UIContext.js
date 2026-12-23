import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

const UIContext = createContext({});

const STORAGE_KEY = "sidebar-open";

// Narrower than this, the sidebar covers the chat.
const isNarrow = () =>
  window.matchMedia("(max-width: 767px)").matches;

function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function save(open) {
  try {
    localStorage.setItem(STORAGE_KEY, String(open));
  } catch {
    // Storage is blocked. The sidebar still works.
  }
}

export function UIContextProvider({ children }) {
  const [asideExpanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(!isNarrow() && readSaved() !== "false");
  }, []);

  const setAsideExpanded = useCallback((open) => {
    setExpanded(open);

    // On a phone it only opens for a moment.
    if (!isNarrow()) save(open);
  }, []);

  // After a choice in the sidebar, show the chat behind it.
  const closeAsideIfNarrow = useCallback(() => {
    if (isNarrow()) setExpanded(false);
  }, []);

  const value = useMemo(
    () => ({
      asideExpanded,
      setAsideExpanded,
      closeAsideIfNarrow,
    }),
    [asideExpanded, setAsideExpanded, closeAsideIfNarrow]
  );

  return (
    <UIContext.Provider value={value}>
      {children}
    </UIContext.Provider>
  );
}

export default UIContext;
