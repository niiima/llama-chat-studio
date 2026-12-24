import { useContext } from "react";

import { ChevronsLeftIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ResizeHandle } from "@/components/ui/resize-handle";

import UIContext, {
  ASIDE_SIZE,
  clampSize,
} from "../../context/UIContext";

import Logo from "../Logo";

// Of the icons alone. The same width is in GlobalStyles.
const SLIM_WIDTH = 56;

// Dragged narrower than these, it snaps to icons or hides.
const SLIM_BELOW = 170;
const HIDE_BELOW = 24;

// strip: the column of icons, all that is left in the slim size.
export default function Sidebar({ strip, children }) {
  const {
    aside,
    setAside,
    asideWidth,
    updateLayout,
    closeDrawer,
  } = useContext(UIContext);

  const isSlim = aside === "slim";

  const handleResize = (width, isDone) => {
    if (width < SLIM_BELOW) {
      const next =
        isDone && width < HIDE_BELOW ? "hidden" : "slim";

      if (next !== aside) setAside(next);

      return;
    }

    const next = clampSize(width, ASIDE_SIZE);

    // While dragging, only the style changes. That stays smooth.
    document.documentElement.style.setProperty(
      "--aside-width",
      `${next}px`
    );

    if (isDone) {
      updateLayout({ aside: "full", asideWidth: next });
    } else if (isSlim) {
      updateLayout({ aside: "full", asideWidth: next });
    }
  };

  const handleStep = (change) => {
    const next = clampSize(asideWidth, ASIDE_SIZE) + change;

    if (isSlim) {
      if (change > 0) setAside("full");
    } else if (next < ASIDE_SIZE.min) {
      setAside("slim");
    } else {
      updateLayout({ asideWidth: clampSize(next, ASIDE_SIZE) });
    }
  };

  return (
    <div className="chat-ui dark">
      {aside !== "hidden" && (
        <div
          className="fixed inset-0 z-140 bg-black/50 md:hidden"
          onClick={closeDrawer}
        />
      )}

      <aside
        aria-label="Chats"
        inert={aside === "hidden"}
        data-size={aside}
        className="app-aside"
      >
        <div className="flex h-full overflow-hidden border-r border-border bg-card">
          <div className="flex w-14 shrink-0 flex-col border-r border-border bg-background">
            <div className="flex h-14 shrink-0 items-center justify-center">
              <Logo className="h-8 w-auto" />
            </div>

            {strip}
          </div>

          {/* Keeps its width, so nothing wraps while it closes. */}
          <div inert={isSlim} className="app-aside-panel @container">
            <div className="flex h-14 shrink-0 items-center gap-2 pr-2 pl-4">
              <span className="min-w-0 flex-1 truncate text-[0.95rem] font-bold @max-[13rem]:text-[0.8rem]">
                LlamaChat Studio
              </span>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="max-md:hidden"
                title="Show only icons"
                aria-label="Show only icons"
                onClick={() => setAside("slim")}
              >
                <ChevronsLeftIcon />
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="md:hidden"
                title="Close"
                aria-label="Close sidebar"
                onClick={closeDrawer}
              >
                <XIcon />
              </Button>
            </div>

            {children}
          </div>
        </div>

        <ResizeHandle
          side="left"
          label="Sidebar width"
          className="max-md:hidden"
          value={isSlim ? SLIM_WIDTH : asideWidth}
          min={SLIM_WIDTH}
          max={ASIDE_SIZE.max}
          onResize={handleResize}
          onStep={handleStep}
          onReset={() =>
            updateLayout({
              aside: "full",
              asideWidth: ASIDE_SIZE.initial,
            })
          }
        />
      </aside>
    </div>
  );
}
