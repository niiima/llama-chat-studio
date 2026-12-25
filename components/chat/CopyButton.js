import { useEffect, useRef, useState } from "react";

import { CheckIcon, CopyIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

async function copy(text) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return;
  }

  // Pages opened by IP address over http have no clipboard API.
  const area = document.createElement("textarea");

  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";

  // An open dialog takes the focus back from anything outside it.
  const dialog = document.activeElement?.closest("[role=dialog]");

  (dialog || document.body).append(area);
  area.select();

  const copied = document.execCommand("copy");

  area.remove();

  if (!copied) throw new Error("Copy was refused");
}

export default function CopyButton({
  text,
  label = "Copy message",
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleClick = async () => {
    try {
      await copy(text);

      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => setCopied(false),
        1500
      );
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      title={copied ? "Copied" : label}
      aria-label={copied ? "Copied" : label}
      onClick={handleClick}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  );
}
