import { forwardRef } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupTextarea,
} from "@/components/ui/input-group";

/*
 * A text box with a row of buttons under it. Used to write a new
 * message and to edit an old one.
 *
 * Enter submits and Shift+Enter starts a new line.
 */
const MessageBox = forwardRef(function MessageBox(
  { value, onChange, onSubmit, onKeyDown, children, ...props },
  ref
) {
  const handleKeyDown = (event) => {
    onKeyDown?.(event);

    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      // Enter that only confirms a word in an input method.
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      onSubmit();
    }
  };

  return (
    <InputGroup className="rounded-xl">
      <InputGroupTextarea
        ref={ref}
        rows={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        // Each line follows the language it is typed in.
        className="max-h-60 min-h-11 px-3.5 pt-3 pb-1 text-start leading-6 [unicode-bidi:plaintext]"
        {...props}
      />

      <InputGroupAddon align="block-end">
        {children}
      </InputGroupAddon>
    </InputGroup>
  );
});

export default MessageBox;
