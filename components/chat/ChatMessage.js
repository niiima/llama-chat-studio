import { memo, useEffect, useRef, useState } from "react";

import moment from "moment";

import { PencilIcon, RefreshCwIcon } from "lucide-react";

import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  Message,
  MessageContent,
  MessageFooter,
} from "@/components/ui/message";

import ThinkingBlock from "../ThinkingBlock";

import CopyButton from "./CopyButton";
import Markdown from "./Markdown";
import MessageBox from "./MessageBox";

function EditBox({ content, replacesMore, onCancel, onSubmit }) {
  const [text, setText] = useState(content);
  const inputRef = useRef(null);

  useEffect(() => {
    const input = inputRef.current;

    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  const submit = () => {
    if (text.trim()) onSubmit(text);
  };

  return (
    <MessageBox
      ref={inputRef}
      value={text}
      onChange={setText}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
      aria-label="Edit message"
    >
      {replacesMore && (
        <span className="text-xs font-normal">
          Replaces the messages after it
        </span>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="ml-auto"
        onClick={onCancel}
      >
        Cancel
      </Button>

      <Button
        type="button"
        size="sm"
        disabled={!text.trim()}
        onClick={submit}
      >
        Send
      </Button>
    </MessageBox>
  );
}

function UserMessage({
  message,
  markdown,
  isLast,
  disabled,
  onEdit,
}) {
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing && !disabled) {
    return (
      <EditBox
        content={message.content}
        replacesMore={!isLast}
        onCancel={() => setIsEditing(false)}
        onSubmit={(text) => {
          setIsEditing(false);
          onEdit(message._id, text);
        }}
      />
    );
  }

  return (
    <Message align="end" data-message-id={message._id}>
      <MessageContent className="gap-1">
        <Bubble variant="secondary" align="end">
          <BubbleContent className="px-3.5 py-2.5">
            <Markdown
              content={message.content}
              enabled={markdown}
              keepBreaks
            />
          </BubbleContent>
        </Bubble>

        {message._id && (
          <MessageFooter className="gap-0.5 px-1">
            <span className="mr-1 font-normal">
              {formatTime(message.timestamp)}
            </span>

            <CopyButton text={message.content} />

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Edit and resend"
              aria-label="Edit and resend"
              disabled={disabled}
              onClick={() => setIsEditing(true)}
            >
              <PencilIcon />
            </Button>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}

// With the date, unless it was today.
function formatTime(timestamp) {
  const time = moment(timestamp);

  return time.format(
    time.isSame(moment(), "day") ? "HH:mm" : "D MMM YYYY, HH:mm"
  );
}

function AssistantMessage({
  message,
  markdown,
  showReasoning,
  isLast,
  disabled,
  onRegenerate,
}) {
  return (
    <Message data-message-id={message._id}>
      <MessageContent className="gap-1.5">
        <Bubble variant="ghost" className="w-full">
          <BubbleContent className="w-full">
            <ThinkingBlock
              reasoning={message.reasoning}
              visible={showReasoning}
              // Thinking ends where the answer starts.
              isStreaming={!message._id && !message.content}
            />

            {message.content && (
              <Markdown
                content={message.content}
                enabled={markdown}
              />
            )}
          </BubbleContent>
        </Bubble>

        {message._id && (
          <MessageFooter className="gap-0.5">
            <CopyButton text={message.content || ""} />

            {isLast && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                title="Regenerate"
                aria-label="Regenerate"
                disabled={disabled}
                onClick={() => onRegenerate(message._id)}
              >
                <RefreshCwIcon />
              </Button>
            )}

            <span className="ml-1 min-w-0 truncate font-normal">
              {formatTime(message.timestamp)}
              {message.engine && ` · ${message.engine}`}
            </span>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}

/*
 * A message without _id is not saved yet and has no buttons.
 *
 * memo: a new token must not draw a long conversation again.
 */
function ChatMessage(props) {
  return props.message.role === "user" ? (
    <UserMessage {...props} />
  ) : (
    <AssistantMessage {...props} />
  );
}

export default memo(ChatMessage);
