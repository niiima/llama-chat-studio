import { useEffect, useRef, useState } from "react";

import { ArrowUpIcon, SquareIcon } from "lucide-react";

import { InputGroupButton } from "@/components/ui/input-group";
import { useMessageScroller } from "@/components/ui/message-scroller";

import MessageBox from "./MessageBox";

/*
 * drafts: unfinished messages by chat id. A plain object that
 * outlives this box, which is made anew for every chat.
 *
 * isAnswering: this chat is being answered.
 * isBusy: another chat is, and the model does one at a time.
 */
export default function Composer({
  chatId,
  drafts,
  isAnswering,
  isBusy,
  onSend,
  onStop,
}) {
  const [draft, setDraftText] = useState(
    drafts[chatId] || ""
  );
  const inputRef = useRef(null);
  const { scrollToEnd } = useMessageScroller();

  const canSend =
    Boolean(draft.trim()) && !isAnswering && !isBusy;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const setDraft = (text) => {
    drafts[chatId] = text;
    setDraftText(text);
  };

  const handleSend = async () => {
    if (!canSend) return;

    setDraft("");
    scrollToEnd();

    const sent = await onSend(draft);

    // Give the text back, unless a new one was started.
    if (!sent && !drafts[chatId]) setDraft(draft);
  };

  return (
    <div className="shrink-0 px-4 pt-2 pb-4">
      <div className="mx-auto w-full max-w-3xl">
        <MessageBox
          ref={inputRef}
          value={draft}
          onChange={setDraft}
          onSubmit={handleSend}
          placeholder="Ask anything..."
          aria-label="Message"
        >
          <span className="min-w-0 truncate text-xs font-normal">
            {isBusy
              ? "Another chat is being answered"
              : "Shift+Enter for a new line"}
          </span>

          {isAnswering ? (
            <InputGroupButton
              variant="secondary"
              size="icon-sm"
              className="ml-auto rounded-full"
              title="Stop"
              aria-label="Stop"
              onClick={onStop}
            >
              <SquareIcon className="size-3.5 fill-current" />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              variant="default"
              size="icon-sm"
              className="ml-auto rounded-full"
              title="Send"
              aria-label="Send"
              disabled={!canSend}
              onClick={handleSend}
            >
              <ArrowUpIcon />
            </InputGroupButton>
          )}
        </MessageBox>
      </div>
    </div>
  );
}
