import { useState } from "react";

import { DatabaseIcon, RefreshCwIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const Code = ({ children }) => (
  <code className="rounded bg-muted px-1.5 py-0.5 text-[0.9em] text-foreground">
    {children}
  </code>
);

// How to start MongoDB, by the system it runs on.
const STEPS = {
  win32: [
    <>
      Press <Code>Win + R</Code>, type <Code>services.msc</Code> and
      press Enter.
    </>,
    <>
      Find <strong>MongoDB Server</strong> in the list, right-click it
      and choose <strong>Start</strong>.
    </>,
  ],
  darwin: [
    <>
      Run <Code>brew services start mongodb-community</Code> in a
      terminal.
    </>,
  ],
  linux: [
    <>
      Run <Code>sudo systemctl start mongod</Code> in a terminal.
    </>,
  ],
};

function describe({ code, system, message }) {
  if (code === "app_unavailable") {
    return {
      title: "The app isn't answering",
      text: "Its server has stopped. Start it again in the terminal where it was running.",
    };
  }

  if (code !== "database_unavailable") {
    return {
      title: "Your chats could not be loaded",
      text: `${message} The terminal where the app runs shows the details.`,
    };
  }

  if (system === "remote") {
    return {
      title: "The database can't be reached",
      text: "Your chats are stored in MongoDB on another computer. Check that it is running, your network, and MONGODB_URI in the .env file.",
    };
  }

  return {
    title: "MongoDB isn't running",
    text: "It is the database that stores your chats, and it has to run on this computer.",
    steps: STEPS[system],
    hint: "If it does not start, or stops again, check that the disk is not full.",
  };
}

/*
 * Says why the chats are not here and what to do about it. It takes
 * the whole page, or with isBanner a strip above a chat in use.
 */
export default function ConnectionProblem({
  problem,
  onRetry,
  isBanner = false,
}) {
  const [isTrying, setIsTrying] = useState(false);

  const { title, text, steps, hint } = describe(problem);

  const retry = async () => {
    setIsTrying(true);

    // A failure comes back as a new problem.
    await onRetry().catch(() => {});

    setIsTrying(false);
  };

  const button = (
    <Button
      type="button"
      size={isBanner ? "sm" : "lg"}
      disabled={isTrying}
      onClick={retry}
    >
      <RefreshCwIcon
        className={isTrying ? "motion-safe:animate-spin" : ""}
      />
      {isTrying ? "Checking…" : "Try again"}
    </Button>
  );

  if (isBanner) {
    return (
      <div className="chat-ui dark">
        <div
          role="alert"
          className="fixed top-3 left-1/2 z-190 flex w-[min(560px,calc(100vw-1.5rem))] -translate-x-1/2 items-center gap-3 rounded-xl border border-input bg-card p-3 shadow-lg"
        >
          <DatabaseIcon className="size-5 shrink-0 text-primary" />

          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{title}</p>
            <p className="text-muted-foreground">
              Nothing can be saved until it works again.
              {problem.system === "win32" &&
                " Start MongoDB Server in services.msc."}
            </p>
          </div>

          {button}
        </div>
      </div>
    );
  }

  return (
    <div className="chat-ui dark">
      <main className="chat-scroll fixed inset-0 flex overflow-y-auto bg-background p-4">
        <div
          role="alert"
          className="m-auto flex w-full max-w-lg flex-col items-start gap-4 rounded-xl border border-border bg-card p-6"
        >
          <DatabaseIcon className="size-8 text-primary" />

          <h1 className="text-xl font-bold">{title}</h1>

          <p className="text-sm text-muted-foreground">{text}</p>

          {steps && (
            <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
              {steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          )}

          {hint && (
            <p className="text-sm text-muted-foreground">{hint}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {button}

            <span className="text-xs text-muted-foreground">
              This page also opens by itself once it works.
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
