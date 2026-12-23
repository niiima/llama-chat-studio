import { useContext, useEffect } from "react";

import { PanelLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import UIContext from "../../context/UIContext";

import Logo from "../Logo";

export default function Sidebar({ children }) {
  const {
    asideExpanded,
    setAsideExpanded,
    closeAsideIfNarrow,
  } = useContext(UIContext);

  useEffect(() => {
    if (!asideExpanded) return;

    const handleKeyDown = (event) => {
      // Escape in a text box there cancels the typing instead.
      if (event.key === "Escape" && !event.defaultPrevented) {
        closeAsideIfNarrow();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () =>
      document.removeEventListener("keydown", handleKeyDown);
  }, [asideExpanded, closeAsideIfNarrow]);

  return (
    <div className="chat-ui dark">
      {asideExpanded && (
        <div
          className="fixed inset-0 z-140 bg-black/50 md:hidden"
          onClick={closeAsideIfNarrow}
        />
      )}

      <aside
        aria-label="Chats"
        inert={!asideExpanded}
        data-open={asideExpanded}
        className="fixed inset-y-0 left-0 z-150 flex w-[min(300px,85vw)] -translate-x-full flex-col border-r border-border bg-card transition-transform duration-200 data-[open=true]:translate-x-0 motion-reduce:transition-none"
      >
        <div className="flex h-14 shrink-0 items-center gap-2.5 pr-2 pl-4">
          <Logo className="h-8 w-auto shrink-0" />

          <span className="min-w-0 flex-1 truncate text-[0.95rem] font-bold">
            LlamaChat Studio
          </span>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Hide sidebar"
            aria-label="Hide sidebar"
            onClick={() => setAsideExpanded(false)}
          >
            <PanelLeftIcon />
          </Button>
        </div>

        {children}
      </aside>
    </div>
  );
}
