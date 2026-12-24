import BackupBar from "./BackupBar";
import ClaudeImport from "./ClaudeImport";

/*
 * Import, back up and restore in one row of tiles, which fits at
 * every sidebar width. What they ask or report takes a row below.
 */
export default function DataDock({ onImport, onRestore }) {
  return (
    <div className="grid shrink-0 grid-cols-3 gap-1 border-t border-border p-2">
      <ClaudeImport onReload={onImport} />
      <BackupBar onReload={onRestore} />
    </div>
  );
}
