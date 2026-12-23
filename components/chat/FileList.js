import { FileTextIcon, LoaderCircleIcon, XIcon } from "lucide-react";
import { cn } from "cn";

function detailsOf({ isReading, pages, tokens }) {
  if (isReading) return "Reading…";

  const size = `about ${tokens.toLocaleString("en")} tokens`;

  if (!pages) return size;

  return `${pages} ${pages === 1 ? "page" : "pages"}, ${size}`;
}

/*
 * The files of a message, see lib/files/fileRules.js.
 *
 * large: shows images big enough to look at.
 * onRemove: gets the index of a file. Without it, there is no button.
 */
export default function FileList({ files, large, onRemove, className }) {
  if (!files?.length) return null;

  return (
    <ul
      aria-label="Files"
      className={cn(
        "m-0 flex max-w-full list-none flex-wrap gap-2 p-0",
        className
      )}
    >
      {files.map((file, index) => (
        <li key={file.id ?? index} className="relative max-w-full">
          {file.data ? (
            <img
              src={file.data}
              alt={file.name}
              title={file.name}
              className={cn(
                "block rounded-lg border border-border object-contain",
                large ? "max-h-80 max-w-full" : "size-16 object-cover"
              )}
            />
          ) : (
            <div
              title={file.name}
              className="flex h-16 w-60 max-w-full items-center gap-2.5 rounded-lg border border-border bg-muted px-3 text-left"
            >
              {file.isReading ? (
                <LoaderCircleIcon className="size-5 shrink-0 animate-spin text-muted-foreground" />
              ) : (
                <FileTextIcon className="size-5 shrink-0 text-muted-foreground" />
              )}

              <div className="min-w-0">
                <div
                  dir="auto"
                  className="truncate text-left text-sm font-medium text-foreground"
                >
                  {file.name}
                </div>

                <div className="truncate text-xs font-normal text-muted-foreground">
                  {detailsOf(file)}
                </div>
              </div>
            </div>
          )}

          {onRemove && (
            <button
              type="button"
              title={`Remove ${file.name}`}
              aria-label={`Remove ${file.name}`}
              className="absolute -top-1.5 -right-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full border border-border bg-background p-0 text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => onRemove(index)}
            >
              <XIcon className="size-3" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
