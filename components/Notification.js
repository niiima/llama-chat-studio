import { useEffect } from "react";

import { CircleCheckIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const DURATION = 10000;

// Says that something worked. It goes away by itself.
export default function Notification({ children, onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, DURATION);

    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="chat-ui dark">
      <div
        role="status"
        className="fixed top-3 left-1/2 z-190 flex w-[min(480px,calc(100vw-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-xl border border-input bg-card p-3 shadow-lg"
      >
        <CircleCheckIcon className="size-5 shrink-0 text-primary" />

        <p className="min-w-0 flex-1 text-sm break-words">{children}</p>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Dismiss"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}
