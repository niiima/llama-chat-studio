import { useContext, useState } from "react";

import { Dialog } from "radix-ui";

import { Button } from "@/components/ui/button";

import ChatContext from "../context/ChatContext";
import { DEFAULT_CONTEXT, MAX_NAME_LENGTH } from "../lib/llama/server";
import { logError } from "../lib/logError";
import { responseError } from "../lib/responseError";

const INPUT =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-xs font-normal outline-none focus-visible:border-ring";

const EMPTY = { key: "", name: "", maxTokens: "" };

/*
 * Adds models from a server, or by hand, and removes added ones.
 * onAdded: gets the key of a new model. Mounted only while open.
 */
export default function ModelDialog({ onAdded, onClose }) {
  const { engines, addModel, removeModel } = useContext(ChatContext);

  // Empty: the server of .env.
  const [address, setAddress] = useState("");

  // { url, models } of the server that was asked.
  const [found, setFound] = useState(null);

  const [byHand, setByHand] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const added = engines.filter((engine) => engine.isAdded);
  const isListed = (key) => engines.some((engine) => engine.key === key);

  const run = async (action) => {
    setBusy(true);
    setError("");

    try {
      await action();
    } catch (problem) {
      logError("ModelDialog:", problem);
      setError(problem.message);
    }

    setBusy(false);
  };

  const detect = () =>
    run(async () => {
      setFound(null);

      const response = await fetch("/api/models/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });

      if (!response.ok) {
        throw await responseError(response, "The server was not reached");
      }

      setFound(await response.json());
    });

  const add = (fields) =>
    run(async () => {
      const model = await addModel(fields);

      onAdded(model.key);
      setByHand(null);
    });

  const field = (name) => ({
    value: byHand[name],
    onChange: (event) =>
      setByHand({ ...byHand, [name]: event.target.value }),
  });

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <div className="chat-ui dark">
          <Dialog.Overlay className="fixed inset-0 z-200 bg-black/60" />

          <Dialog.Content
            aria-describedby={undefined}
            className="chat-scroll fixed top-1/2 left-1/2 z-210 flex max-h-[calc(100dvh-2rem)] w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-xl border border-border bg-card p-4 text-xs outline-none"
          >
            <Dialog.Title className="text-sm font-bold">
              Models
            </Dialog.Title>

            <form
              className="flex flex-col gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                detect();
              }}
            >
              <label className="font-medium" htmlFor="server-address">
                Server address or port
              </label>

              <div className="flex gap-2">
                <input
                  id="server-address"
                  type="text"
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value);
                    setFound(null);
                  }}
                  placeholder="Empty: the default server"
                  className={INPUT}
                />

                <Button type="submit" size="sm" disabled={busy}>
                  Find models
                </Button>
              </div>
            </form>

            {found && (
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {found.models.length === 0 && (
                  <li className="text-muted-foreground">
                    This server lists no text models.
                  </li>
                )}

                {found.models.map((model) => (
                  <li key={model.key} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div dir="auto" className="truncate font-medium">
                        {model.name}
                      </div>
                      <div className="truncate text-muted-foreground">
                        {model.key}
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={busy || isListed(model.key)}
                      onClick={() => add({ ...model, address: found.url })}
                    >
                      {isListed(model.key) ? "In your list" : "Add"}
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            {byHand ? (
              <form
                className="flex flex-col gap-2 border-t border-border pt-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  add({ ...byHand, address });
                }}
              >
                <p className="m-0 text-muted-foreground">
                  It uses the server address above.
                </p>

                <label className="flex flex-col gap-1 font-medium">
                  Model id on the server
                  <input
                    type="text"
                    required
                    autoFocus
                    className={INPUT}
                    {...field("key")}
                  />
                </label>

                <label className="flex flex-col gap-1 font-medium">
                  Name (optional)
                  <input
                    type="text"
                    dir="auto"
                    maxLength={MAX_NAME_LENGTH}
                    className={INPUT}
                    {...field("name")}
                  />
                </label>

                <label className="flex flex-col gap-1 font-medium">
                  Context size (optional)
                  <input
                    type="number"
                    min={512}
                    placeholder={DEFAULT_CONTEXT}
                    className={INPUT}
                    {...field("maxTokens")}
                  />
                </label>

                <Button
                  type="submit"
                  size="sm"
                  className="self-end"
                  disabled={busy || !byHand.key.trim()}
                >
                  Add model
                </Button>
              </form>
            ) : (
              <button
                type="button"
                className="self-start border-0 bg-transparent p-0 text-muted-foreground underline"
                onClick={() => setByHand(EMPTY)}
              >
                Add a model by hand
              </button>
            )}

            {error && (
              <p role="alert" className="m-0 text-destructive wrap-anywhere">
                {error}
              </p>
            )}

            {added.length > 0 && (
              <div className="border-t border-border pt-3">
                <h3 className="m-0 mb-1 text-xs font-medium">
                  Added by you
                </h3>

                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {added.map((engine) => (
                    <li key={engine.id} className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <div dir="auto" className="truncate">
                          {engine.name}
                        </div>
                        <div className="truncate text-muted-foreground">
                          {engine.url || "Default server"}
                        </div>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        aria-label={`Remove ${engine.name}`}
                        onClick={() => run(() => removeModel(engine.id))}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="self-end"
              onClick={onClose}
            >
              Close
            </Button>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
