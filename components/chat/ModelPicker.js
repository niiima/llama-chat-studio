import { CheckIcon, ChevronDownIcon, Settings2Icon } from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { InputGroupButton } from "@/components/ui/input-group";

const ITEM =
  "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs outline-none select-none data-highlighted:bg-muted";

/*
 * The model of the next answer: a small pill in the message box.
 * onSettings: opens the settings, where models are added and removed.
 */
export default function ModelPicker({
  engines,
  value,
  onPick,
  onSettings,
}) {
  const current = engines.find((engine) => engine.key === value);
  const name = current?.name || value;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <InputGroupButton
          className="min-w-0 rounded-full px-2.5 font-normal text-muted-foreground data-[state=open]:bg-muted"
          aria-label={`Model: ${name}`}
          title="Choose the model"
        >
          <span dir="auto" className="truncate">
            {name}
          </span>
          <ChevronDownIcon className="size-3 shrink-0 opacity-70" />
        </InputGroupButton>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <div className="chat-ui dark">
          <DropdownMenu.Content
            side="top"
            align="start"
            sideOffset={8}
            collisionPadding={12}
            className="chat-scroll z-200 max-h-[min(20rem,var(--radix-dropdown-menu-content-available-height))] w-64 overflow-y-auto rounded-xl border border-border bg-card p-1 text-foreground shadow-lg"
          >
            <DropdownMenu.RadioGroup value={value} onValueChange={onPick}>
              {engines.map((engine) => (
                <DropdownMenu.RadioItem
                  key={engine.key}
                  value={engine.key}
                  className={ITEM}
                >
                  <span dir="auto" className="min-w-0 flex-1 truncate">
                    {engine.name || engine.key}
                  </span>
                  <DropdownMenu.ItemIndicator>
                    <CheckIcon className="size-3.5 text-primary" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>

            <DropdownMenu.Separator className="mx-1 my-1 h-px bg-border" />

            <DropdownMenu.Item
              className={`${ITEM} text-muted-foreground`}
              onSelect={onSettings}
            >
              <Settings2Icon className="size-3.5 shrink-0" />
              Model settings…
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </div>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
