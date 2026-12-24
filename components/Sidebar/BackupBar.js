import { useRef, useState } from "react";

import { DatabaseBackupIcon, UploadIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { backupFileName } from "../../lib/backup/backupFile";
import { responseError } from "../../lib/responseError";

// Still true once the database works again.
const UNREACHABLE = {
  backup: "No backup was made. The database could not be reached.",
  restore: "The restore did not finish. The database could not be reached.",
};

const count = (number, word) =>
  `${number} ${word}${number === 1 ? "" : "s"}`;

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  link.click();

  // Some browsers still read it for a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function describeRestore({ added, kept }) {
  const parts = [`${count(added.chats, "chat")} added`];

  if (added.projects) {
    parts.push(`${count(added.projects, "project")} added`);
  }

  if (added.models) {
    parts.push(`${count(added.models, "model")} added`);
  }

  if (kept.chats) {
    parts.push(`${count(kept.chats, "chat")} already here`);
  }

  return `Restored: ${parts.join(", ")}.`;
}

/*
 * Below the chats: saves all of them as one file, and adds what is
 * missing from such a file.
 */
export default function BackupBar({ onReload }) {
  const fileRef = useRef(null);

  // The chosen file, until the person confirms.
  const [file, setFile] = useState(null);

  // "backup", "restore" or null
  const [busy, setBusy] = useState(null);

  // { text, isError } or null
  const [result, setResult] = useState(null);

  const run = async (name, action) => {
    setBusy(name);
    setResult(null);

    try {
      setResult({ text: await action() });
    } catch (error) {
      const isUnreachable = error.code === "database_unavailable";

      // Shown below the buttons. "next dev" covers the page for each
      // console.error, also when the person only chose a wrong file.
      console.warn(`BackupBar, ${name}:`, error.message);

      setResult({
        text: isUnreachable ? UNREACHABLE[name] : error.message,
        isError: true,
      });

      // Shows how to start the database, and waits for it.
      if (isUnreachable) onReload().catch(() => {});
    } finally {
      setBusy(null);
    }
  };

  const backUp = () =>
    run("backup", async () => {
      const response = await fetch("/api/backup");

      if (!response.ok) {
        throw await responseError(
          response,
          "The backup could not be made"
        );
      }

      // Complete before it is saved, so never half a backup.
      const blob = await response.blob();
      const { data } = JSON.parse(await blob.text());

      download(blob, backupFileName());

      return `Backup of ${count(data.chats.length, "chat")} downloaded. Keep a copy on another drive.`;
    });

  const restore = () =>
    run("restore", async () => {
      const chosen = file;

      setFile(null);

      const response = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: chosen,
      });

      if (!response.ok) {
        throw await responseError(
          response,
          "This file is not a LlamaChat Studio backup."
        );
      }

      const counts = await response.json();

      // It is restored by now, also if the list cannot be loaded.
      await onReload().catch(() => {});

      return describeRestore(counts);
    });

  return (
    <div className="contents">
      {file ? (
        <div className="col-span-full flex flex-col gap-2 px-1 pt-1 text-sm">
          <p className="wrap-anywhere">
            Restore from <bdi>{file.name}</bdi>?
          </p>

          <p className="text-xs text-muted-foreground">
            Chats that are missing here are added, also ones you deleted
            after the backup. The chats you have now do not change.
          </p>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              autoFocus
              onClick={() => setFile(null)}
            >
              Cancel
            </Button>

            <Button type="button" size="sm" onClick={restore}>
              Restore
            </Button>
          </div>
        </div>
      ) : (
        <div className="contents">
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-w-0 flex-col gap-1 px-1 py-1.5 text-[0.6875rem] leading-4 text-muted-foreground"
            title="Back up all chats and projects as one file"
            aria-label="Back up chats"
            disabled={Boolean(busy)}
            onClick={backUp}
          >
            <DatabaseBackupIcon />
            <span className="max-w-full truncate">
              {busy === "backup" ? "Saving…" : "Back up"}
            </span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            className="h-auto min-w-0 flex-col gap-1 px-1 py-1.5 text-[0.6875rem] leading-4 text-muted-foreground"
            title="Restore missing chats from a backup file"
            disabled={Boolean(busy)}
            onClick={() => fileRef.current.click()}
          >
            <UploadIcon />
            <span className="max-w-full truncate">
              {busy === "restore" ? "Restoring…" : "Restore"}
            </span>
          </Button>
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        aria-label="Backup file"
        onChange={(event) => {
          setFile(event.target.files[0] || null);
          setResult(null);

          // So that the same file can be chosen again.
          event.target.value = "";
        }}
      />

      <p
        role="status"
        data-error={result?.isError}
        className="col-span-full px-1 pb-1 text-xs text-muted-foreground empty:hidden data-[error=true]:text-destructive"
      >
        {result?.text}
      </p>
    </div>
  );
}
