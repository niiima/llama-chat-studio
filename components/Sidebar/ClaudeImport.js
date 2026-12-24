import { useRef, useState } from "react";

import { ImportIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { inBatches, readExport } from "../../lib/claude/readExport";
import { responseError } from "../../lib/responseError";

const count = (number, word) =>
  `${number.toLocaleString("en")} ${word}${number === 1 ? "" : "s"}`;

const EMPTY = { added: 0, updated: 0, kept: 0, continued: 0, shortened: 0 };

function describe(totals, { large }) {
  const parts = [`${count(totals.added, "chat")} added`];

  if (totals.updated) parts.push(`${totals.updated} updated`);
  if (totals.kept) parts.push(`${totals.kept} already here`);

  const sentences = [`Imported: ${parts.join(", ")}.`];

  if (totals.continued) {
    sentences.push(
      `${count(totals.continued, "chat")} not updated, because you continued here.`
    );
  }

  if (large) {
    sentences.push(`${count(large, "chat")} too large to import.`);
  }

  if (totals.shortened) {
    sentences.push(
      `The instructions of ${count(totals.shortened, "project")} were too long and were shortened.`
    );
  }

  return sentences.join(" ");
}

async function send(chats, projects) {
  const response = await fetch("/api/import/claude", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chats, projects }),
  });

  if (!response.ok) {
    throw await responseError(
      response,
      "The import did not finish. You can safely try again."
    );
  }

  return response.json();
}

// Below the chats: adds the chats from a claude.ai data export.
export default function ClaudeImport({ onReload }) {
  const fileRef = useRef(null);

  // What the chosen files hold, until the person confirms.
  const [found, setFound] = useState(null);

  // What is happening, or null
  const [progress, setProgress] = useState(null);

  // { text, isError } or null
  const [result, setResult] = useState(null);

  const fail = (error) => {
    // Shown below the button. "next dev" covers the page for each
    // console.error, also when the person only chose a wrong file.
    console.warn("ClaudeImport:", error.message);

    setResult({ text: error.message, isError: true });
  };

  const read = async (files) => {
    setResult(null);
    setProgress("Reading the export…");

    try {
      setFound(await readExport(files));
    } catch (error) {
      fail(error);
    } finally {
      setProgress(null);
    }
  };

  const save = async () => {
    const { chats, projects } = found;
    const totals = { ...EMPTY };
    let done = 0;

    setFound(null);

    try {
      for (const batch of inBatches(chats)) {
        setProgress(`Importing ${done} of ${chats.length}…`);

        const counts = await send(
          batch,
          // With the first chats that need them.
          projects.filter(({ id }) =>
            batch.some(({ projectId }) => projectId === id)
          )
        );

        for (const name in totals) totals[name] += counts[name];
        done += batch.length;
      }

      setResult({ text: describe(totals, found) });
    } catch (error) {
      fail(error);
    } finally {
      setProgress(null);

      // Also shows what was added before a failure, or how to start
      // the database.
      onReload().catch(() => {});
    }
  };

  return (
    <div className="contents">
      {found ? (
        <div className="col-span-full flex flex-col gap-2 px-1 pt-1 text-sm">
          <p>
            Import {count(found.chats.length, "Claude chat")}
            {found.projects.length > 0 &&
              ` and ${count(found.projects.length, "project")}`}
            ?
          </p>

          <p className="text-xs text-muted-foreground">
            They stay on this computer. Chats you imported before are
            not added twice. Uploaded files are not in the export.
          </p>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              autoFocus
              onClick={() => setFound(null)}
            >
              Cancel
            </Button>

            <Button type="button" size="sm" onClick={save}>
              Import
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="ghost"
          className="h-auto min-w-0 flex-col gap-1 px-1 py-1.5 text-[0.6875rem] leading-4 text-muted-foreground"
          title="Import Claude chats from a data export (ZIP or JSON)"
          aria-label="Import Claude chats"
          disabled={Boolean(progress)}
          onClick={() => fileRef.current.click()}
        >
          <ImportIcon />
          Import
        </Button>
      )}

      <input
        ref={fileRef}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        multiple
        hidden
        aria-label="Claude export"
        onChange={(event) => {
          const files = [...event.target.files];

          // So that the same file can be chosen again.
          event.target.value = "";

          if (files.length) read(files);
        }}
      />

      <p
        role="status"
        data-error={result?.isError}
        className="col-span-full px-1 pb-1 text-xs wrap-anywhere text-muted-foreground empty:hidden data-[error=true]:text-destructive"
      >
        {progress || result?.text}
      </p>
    </div>
  );
}
