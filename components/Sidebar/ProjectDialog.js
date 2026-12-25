import { useState } from "react";

import { Dialog } from "radix-ui";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import {
  DEFAULT_ICON,
  MAX_INSTRUCTIONS_LENGTH,
  MAX_NAME_LENGTH,
  PROJECT_COLORS,
  PROJECT_ICONS,
} from "../../lib/projects/projectOptions";
import { logError } from "../../lib/logError";

import DeleteProject from "./DeleteProject";
import ProjectIcon from "./ProjectIcon";

/*
 * Creates a project, or edits the one it is given. It is mounted
 * only while it is open, so it always starts with saved values.
 *
 * chats: those of the project. answeringCount: how many of them are
 * being answered.
 */
export default function ProjectDialog({
  project,
  chats = [],
  answeringCount = 0,
  onSave,
  onDelete,
  onClose,
}) {
  const [name, setName] = useState(project?.name || "");
  const [instructions, setInstructions] = useState(
    project?.instructions || ""
  );
  const [icon, setIcon] = useState(project?.icon || DEFAULT_ICON);
  const [color, setColor] = useState(
    project?.color || PROJECT_ICONS[DEFAULT_ICON]
  );

  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action) => {
    setBusy(true);
    setError("");

    try {
      await action();
      onClose();
    } catch (problem) {
      logError("ProjectDialog:", problem);
      setError(problem.message);
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && !busy && onClose()}>
      <Dialog.Portal>
        <div className="chat-ui dark">
          <Dialog.Overlay className="fixed inset-0 z-200 bg-black/60" />

          <Dialog.Content
            aria-describedby={undefined}
            // A click beside it must not lose what was typed.
            onInteractOutside={(event) => event.preventDefault()}
            className="chat-scroll fixed top-1/2 left-1/2 z-210 max-h-[calc(100dvh-2rem)] w-[min(520px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-5 outline-none"
          >
            {confirming ? (
              <DeleteProject
                project={project}
                chats={chats}
                answeringCount={answeringCount}
                busy={busy}
                error={error}
                onDelete={(confirmed) => run(() => onDelete(confirmed))}
                onCancel={() => {
                  setError("");
                  setConfirming(false);
                }}
              />
            ) : (
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();

                  run(() =>
                    onSave({ name, icon, color, instructions })
                  );
                }}
              >
                <Dialog.Title className="flex items-center gap-2.5 text-base font-bold">
                  <ProjectIcon
                    icon={icon}
                    color={color}
                    className="size-6"
                  />
                  {project ? "Edit project" : "New project"}
                </Dialog.Title>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Name
                  <input
                    type="text"
                    dir="auto"
                    required
                    maxLength={MAX_NAME_LENGTH}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm font-normal outline-none focus-visible:border-ring"
                  />
                </label>

                <fieldset className="min-w-0">
                  <legend className="pb-1.5 text-sm font-medium">
                    Icon
                  </legend>

                  <div className="grid grid-cols-8 gap-1">
                    {Object.entries(PROJECT_ICONS).map(
                      ([key, ownColor]) => (
                        <button
                          key={key}
                          type="button"
                          title={key}
                          aria-label={`Icon: ${key}`}
                          aria-pressed={key === icon}
                          onClick={() => {
                            setIcon(key);
                            setColor(ownColor);
                          }}
                          className="flex h-10 items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-[var(--app-hover)]"
                        >
                          <ProjectIcon
                            icon={key}
                            color={key === icon ? color : ownColor}
                            className="size-5"
                          />
                        </button>
                      )
                    )}
                  </div>
                </fieldset>

                <fieldset className="min-w-0">
                  <legend className="pb-1.5 text-sm font-medium">
                    Color
                  </legend>

                  <div className="flex flex-wrap gap-2.5 p-1">
                    {Object.entries(PROJECT_COLORS).map(
                      ([key, value]) => (
                        <button
                          key={key}
                          type="button"
                          title={key}
                          aria-label={`Color: ${key}`}
                          aria-pressed={key === color}
                          onClick={() => setColor(key)}
                          style={{ background: value }}
                          className="size-6 rounded-full ring-offset-2 ring-offset-card outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-foreground"
                        />
                      )
                    )}
                  </div>
                </fieldset>

                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  Instructions
                  <span className="text-xs font-normal text-muted-foreground">
                    The model follows these in every chat of this
                    project. A chat&apos;s own system prompt is
                    added after them.
                  </span>
                  <Textarea
                    dir="auto"
                    value={instructions}
                    maxLength={MAX_INSTRUCTIONS_LENGTH}
                    onChange={(event) =>
                      setInstructions(event.target.value)
                    }
                    placeholder="For example: Answer in Persian and keep code comments in English."
                    className="max-h-72 min-h-32 font-normal"
                  />
                  <span className="text-right text-xs font-normal text-muted-foreground">
                    {instructions.length} / {MAX_INSTRUCTIONS_LENGTH}
                  </span>
                </label>

                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}

                <div className="flex items-center gap-2">
                  {project && (
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => {
                        setError("");
                        setConfirming(true);
                      }}
                    >
                      Delete
                    </Button>
                  )}

                  <span className="flex-1" />

                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={onClose}
                  >
                    Cancel
                  </Button>

                  <Button
                    type="submit"
                    disabled={busy || !name.trim()}
                  >
                    {project ? "Save" : "Create project"}
                  </Button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
