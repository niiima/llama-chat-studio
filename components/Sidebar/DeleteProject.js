import { useState } from "react";

import { Dialog } from "radix-ui";

import { Button } from "@/components/ui/button";

import {
  countChats,
  isProjectName,
} from "../../lib/projects/projectDeletion";

/*
 * Asks before a project is deleted with its chats. When it has any, its
 * name must be typed.
 *
 * chats: all of them, also the archived ones.
 */
export default function DeleteProject({
  project,
  chats,
  answeringCount,
  busy,
  error,
  onDelete,
  onCancel,
}) {
  const [typed, setTyped] = useState("");

  const count = chats.length;
  const archivedCount = chats.filter((chat) => chat.archived).length;
  const isConfirmed = !count || isProjectName(typed, project.name);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();

        if (isConfirmed && !busy) {
          onDelete({ name: typed, chatCount: count });
        }
      }}
    >
      <Dialog.Title className="text-base font-bold">
        {count
          ? `Delete this project and its ${countChats(count)}?`
          : "Delete this project?"}
      </Dialog.Title>

      <div className="flex flex-col gap-2 text-sm">
        <p className="break-words">
          <bdi className="font-semibold">{project.name}</bdi>
          {count
            ? `, its instructions and ${countChats(count)} will be deleted for good.`
            : " has no chats. It will be deleted for good, with its instructions."}
          {archivedCount > 0 &&
            ` That includes ${archivedCount} in the archive.`}
        </p>

        {answeringCount > 0 && (
          <p>
            {answeringCount === 1
              ? "One of the chats is being answered now. That answer stops."
              : `${answeringCount} of the chats are being answered now. Those answers stop.`}
          </p>
        )}

        {count > 0 && (
          <p className="text-muted-foreground">
            To keep a chat, move it out of the project first.
          </p>
        )}
      </div>

      {count > 0 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Type the name of the project to confirm
          <input
            type="text"
            dir="auto"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            placeholder={project.name}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm font-normal outline-none focus-visible:border-ring"
          />
        </label>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          autoFocus={!count}
          disabled={busy}
          onClick={onCancel}
        >
          Keep it
        </Button>

        <Button
          type="submit"
          variant="destructive"
          disabled={busy || !isConfirmed}
        >
          {busy
            ? "Deleting…"
            : count
              ? `Delete project and ${countChats(count)}`
              : "Delete project"}
        </Button>
      </div>
    </form>
  );
}
