import { useContext, useEffect, useRef, useState } from "react";

import { ArrowUpIcon, PaperclipIcon, SquareIcon } from "lucide-react";

import { InputGroupButton } from "@/components/ui/input-group";
import { useMessageScroller } from "@/components/ui/message-scroller";

import useVision from "../../hooks/useVision";
import { contextOf, roomForMessages } from "../../lib/chat/contextSize";
import { MAX_FILES } from "../../lib/files/fileRules";
import { readFile } from "../../lib/files/readFile";
import { canSeeImages } from "../../lib/llama/vision";
import ChatContext from "../../context/ChatContext";

import SettingsDialog from "../SettingsDialog";

import FileList from "./FileList";
import MessageBox from "./MessageBox";
import ModelPicker from "./ModelPicker";

const EMPTY = { text: "", files: [] };

const isEmpty = ({ text, files }) => !text && !files.length;

// What is wrong with sending these files to this model, if anything.
function fileProblem(files, pane, vision, engines) {
  const hasImages = files.some((file) => file.kind === "image");

  if (hasImages && canSeeImages(vision, pane.engine.key) === false) {
    const others = engines
      .filter((engine) => vision[engine.key])
      .map((engine) => engine.name);

    return {
      text: `${pane.engine.name} can't see images. ${
        others.length
          ? `Choose ${others.join(" or ")} as the model to send them.`
          : "Choose another model to send them."
      }`,
      isBlocking: true,
    };
  }

  const tokens = files.reduce(
    (total, file) => total + (file.tokens || 0),
    0
  );

  if (tokens > roomForMessages(contextOf(pane))) {
    return {
      text: files.some((file) => file.kind === "text")
        ? "This is more than the model can read at once. It will only get the beginning of each file."
        : "These images may be more than the model can take at once.",
    };
  }

  return null;
}

/*
 * drafts: unfinished messages by chat id, each { text, files }. A plain
 * object that outlives this box, which is made anew for every chat.
 * A file that is still being read also has isReading.
 *
 * pane: see usePane.
 * addFilesRef: gets a function that adds a list of files.
 * autoFocus: only in the chat in use, when two are open.
 * isAnswering: this chat is being answered.
 * isBusy: the same, or its message is still being saved.
 */
export default function Composer({
  pane,
  drafts,
  addFilesRef,
  autoFocus,
  isAnswering,
  isBusy,
  onSend,
  onStop,
}) {
  const { chatId } = pane;
  const { engines } = useContext(ChatContext);

  const [draft, setDraftState] = useState(() => {
    const { text, files } = drafts[chatId] || EMPTY;

    // Nothing waits any more for files that were being read.
    return { text, files: files.filter((file) => !file.isReading) };
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Why files were not added.
  const [errors, setErrors] = useState([]);

  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const nextId = useRef(0);
  const { scrollToEnd } = useMessageScroller();

  const { text, files } = draft;

  const vision = useVision(
    files.some((file) => file.kind === "image"),
    pane.engine.key
  );

  const problem = fileProblem(files, pane, vision, engines);

  const canSend =
    Boolean(text.trim() || files.length) &&
    !files.some((file) => file.isReading) &&
    !problem?.isBlocking &&
    !isBusy;

  useEffect(() => {
    drafts[chatId] = draft;
    if (autoFocus) inputRef.current?.focus();
  }, []);

  // change: gets the newest draft, because files are read meanwhile.
  const updateDraft = (change) => {
    drafts[chatId] = {
      ...drafts[chatId],
      ...change(drafts[chatId]),
    };

    setDraftState(drafts[chatId]);
  };

  const addFiles = async (list) => {
    const chosen = [...list];
    const room = MAX_FILES - drafts[chatId].files.length;

    setErrors(
      chosen.length > room
        ? [`A message can have up to ${MAX_FILES} files.`]
        : []
    );

    const added = chosen.slice(0, Math.max(0, room)).map((source) => ({
      source,
      id: `${Date.now()}-${(nextId.current += 1)}`,
    }));

    updateDraft((previous) => ({
      files: [
        ...previous.files,
        ...added.map(({ id, source }) => ({
          id,
          name: source.name,
          isReading: true,
        })),
      ],
    }));

    inputRef.current?.focus();

    // One at a time: large photos take a lot of memory.
    for (const { id, source } of added) {
      try {
        const file = await readFile(source);

        updateDraft((previous) => ({
          files: previous.files.map((item) =>
            item.id === id ? { id, ...file } : item
          ),
        }));
      } catch (error) {
        updateDraft((previous) => ({
          files: previous.files.filter((item) => item.id !== id),
        }));

        setErrors((previous) => [...previous, error.message]);
      }
    }
  };

  useEffect(() => {
    addFilesRef.current = addFiles;
  });

  const handlePaste = (event) => {
    // Copied text can come with a picture of it, as from Word.
    if (
      !event.clipboardData.files.length ||
      event.clipboardData.getData("text/plain")
    ) {
      return;
    }

    event.preventDefault();
    addFiles(event.clipboardData.files);
  };

  const handleSend = async () => {
    if (!canSend) return;

    updateDraft(() => EMPTY);
    setErrors([]);
    scrollToEnd();

    const sent = await onSend({
      text,
      files: files.map(({ id, ...file }) => file),
    });

    // Give the message back, unless a new one was started.
    if (!sent && isEmpty(drafts[chatId])) updateDraft(() => draft);
  };

  return (
    <div className="shrink-0 px-4 pt-2 pb-4">
      <div className="mx-auto w-full max-w-3xl">
        <MessageBox
          ref={inputRef}
          value={text}
          onChange={(value) => updateDraft(() => ({ text: value }))}
          onSubmit={handleSend}
          onPaste={handlePaste}
          placeholder="Ask anything..."
          aria-label="Message"
          top={
            files.length > 0 && (
              <FileList
                files={files}
                onRemove={(index) =>
                  updateDraft((previous) => ({
                    files: previous.files.filter(
                      (_, item) => item !== index
                    ),
                  }))
                }
              />
            )
          }
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            hidden
            aria-label="Files to add"
            onChange={(event) => {
              addFiles(event.target.files);
              // The same file can be chosen again after removing it.
              event.target.value = "";
            }}
          />

          <InputGroupButton
            size="icon-sm"
            className="-ml-1 rounded-full"
            title="Add images, PDFs or text files"
            aria-label="Add images, PDFs or text files"
            onClick={() => fileInputRef.current.click()}
          >
            <PaperclipIcon />
          </InputGroupButton>

          <ModelPicker
            engines={engines}
            value={pane.engine.key}
            onPick={pane.changeEngine}
            onSettings={() => setIsSettingsOpen(true)}
          />

          {isAnswering ? (
            <InputGroupButton
              variant="secondary"
              size="icon-sm"
              className="ml-auto shrink-0 rounded-full"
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
              className="ml-auto shrink-0 rounded-full"
              title="Send"
              aria-label="Send"
              disabled={!canSend}
              onClick={handleSend}
            >
              <ArrowUpIcon />
            </InputGroupButton>
          )}
        </MessageBox>

        {/* Outside the box, which moves focus to the text on a click. */}
        {isSettingsOpen && (
          <SettingsDialog
            onAdded={pane.changeEngine}
            onClose={() => setIsSettingsOpen(false)}
          />
        )}

        <div role="status" className="text-xs">
          {errors.map((error, index) => (
            <p
              key={index}
              className="m-0 px-3.5 pt-2 text-destructive wrap-anywhere"
            >
              {error}
            </p>
          ))}

          {problem && (
            <p className="m-0 px-3.5 pt-2 text-muted-foreground">
              {problem.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
