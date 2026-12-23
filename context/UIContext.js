import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

const UIContext = createContext({});

const STORAGE_KEY = "layout";

// Whether the sidebar was open, before it had sizes.
const OLD_STORAGE_KEY = "sidebar-open";

// Below these, the panels slide over the chat instead.
const NARROW = "(max-width: 767px)";
const SETTINGS_NARROW = "(max-width: 1023px)";

/*
 * The widths a panel can be dragged to, in pixels. share: the part of
 * the window it may take at most. The same shares are in GlobalStyles.
 */
export const ASIDE_SIZE = {
  min: 240,
  max: 520,
  initial: 340,
  share: 0.36,
};
export const SETTINGS_SIZE = {
  min: 260,
  max: 520,
  initial: 320,
  share: 0.3,
};

// The part of the width that the left one of two chats takes.
export const SPLIT = { min: 0.25, max: 0.75, initial: 0.5 };

export function clampSize(width, size) {
  const most = Math.max(
    size.min,
    Math.min(size.max, window.innerWidth * size.share)
  );

  return Math.round(Math.min(most, Math.max(size.min, width)));
}

const DEFAULT_LAYOUT = {
  // "full", "slim" (only icons) or "hidden"
  aside: "full",
  asideWidth: ASIDE_SIZE.initial,
  settingsOpen: false,
  settingsWidth: SETTINGS_SIZE.initial,
  split: SPLIT.initial,
};

function isWidth(width, { min, max }) {
  return (
    typeof width === "number" && width >= min && width <= max
  );
}

function readLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!saved) {
      return localStorage.getItem(OLD_STORAGE_KEY) === "false"
        ? { ...DEFAULT_LAYOUT, aside: "hidden" }
        : DEFAULT_LAYOUT;
    }

    return {
      aside: ["full", "slim", "hidden"].includes(saved.aside)
        ? saved.aside
        : "full",
      asideWidth: isWidth(saved.asideWidth, ASIDE_SIZE)
        ? saved.asideWidth
        : ASIDE_SIZE.initial,
      settingsOpen: saved.settingsOpen === true,
      settingsWidth: isWidth(saved.settingsWidth, SETTINGS_SIZE)
        ? saved.settingsWidth
        : SETTINGS_SIZE.initial,
      split: isWidth(saved.split, SPLIT)
        ? saved.split
        : SPLIT.initial,
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function saveLayout(layout) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Storage is blocked. The panels still work.
  }
}

function useMedia(query) {
  return useSyncExternalStore(
    useCallback(
      (onChange) => {
        const media = window.matchMedia(query);

        media.addEventListener("change", onChange);

        return () =>
          media.removeEventListener("change", onChange);
      },
      [query]
    ),
    () => window.matchMedia(query).matches,
    () => true
  );
}

export function UIContextProvider({ children }) {
  // null until the saved layout is read.
  const [layout, setLayout] = useState(null);

  // On a small screen: "chats", "settings" or null.
  const [drawer, setDrawer] = useState(null);

  const isNarrow = useMedia(NARROW);
  const isSettingsNarrow = useMedia(SETTINGS_NARROW);

  useEffect(() => {
    setLayout(readLayout());
  }, []);

  useEffect(() => {
    if (!layout) return;

    saveLayout(layout);

    const { style } = document.documentElement;

    style.setProperty("--aside-width", `${layout.asideWidth}px`);
    style.setProperty(
      "--settings-width",
      `${layout.settingsWidth}px`
    );
    style.setProperty("--split", layout.split);
  }, [layout]);

  // The panels jump to their saved places on load. Only later changes
  // are animated.
  const isReady = layout !== null;

  useEffect(() => {
    if (!isReady) return;

    const timer = setTimeout(() => {
      document.documentElement.setAttribute("data-layout-ready", "");
    }, 100);

    return () => clearTimeout(timer);
  }, [isReady]);

  useEffect(() => {
    if (!drawer) return;

    const handleKeyDown = (event) => {
      // Escape in a text box there cancels the typing instead.
      if (event.key === "Escape" && !event.defaultPrevented) {
        setDrawer(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () =>
      document.removeEventListener("keydown", handleKeyDown);
  }, [drawer]);

  const updateLayout = useCallback((changes) => {
    setLayout((previous) => ({
      ...(previous || DEFAULT_LAYOUT),
      ...changes,
    }));
  }, []);

  const setAside = useCallback(
    (aside) => {
      // On a phone it only opens for a moment.
      if (isNarrow) {
        setDrawer(aside === "hidden" ? null : "chats");
      } else {
        updateLayout({ aside });
      }
    },
    [isNarrow, updateLayout]
  );

  const setSettingsOpen = useCallback(
    (open) => {
      if (isSettingsNarrow) setDrawer(open ? "settings" : null);
      else updateLayout({ settingsOpen: open });
    },
    [isSettingsNarrow, updateLayout]
  );

  // After a choice in a drawer, show the chat behind it.
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const aside = isNarrow
    ? drawer === "chats"
      ? "full"
      : "hidden"
    : layout?.aside || "hidden";

  const settingsOpen = isSettingsNarrow
    ? drawer === "settings"
    : Boolean(layout?.settingsOpen);

  const asideWidth = layout?.asideWidth ?? ASIDE_SIZE.initial;
  const settingsWidth =
    layout?.settingsWidth ?? SETTINGS_SIZE.initial;
  const split = layout?.split ?? SPLIT.initial;

  const value = useMemo(
    () => ({
      aside,
      setAside,
      asideWidth,

      settingsOpen,
      setSettingsOpen,
      settingsWidth,

      split,

      updateLayout,
      closeDrawer,
    }),
    [
      aside,
      setAside,
      asideWidth,
      settingsOpen,
      setSettingsOpen,
      settingsWidth,
      split,
      updateLayout,
      closeDrawer,
    ]
  );

  return (
    <UIContext.Provider value={value}>
      {children}
    </UIContext.Provider>
  );
}

export default UIContext;
