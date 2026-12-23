import { useRef } from "react";

const STEP = 16;

/*
 * The edge of a side panel, to drag it wider or narrower. ChatPanes
 * uses it for the line between two chats.
 *
 * side: the side of the window the panel is on.
 * onResize(width, isDone): isDone is true for the last call of a drag.
 * onStep(change): a key asks for this many pixels more or fewer, up to
 * Infinity.
 */
export function ResizeHandle({
  side,
  label,
  value,
  min,
  max,
  onResize,
  onStep,
  onReset,
  className = "",
}) {
  // Where in the handle it was taken, so that the edge does not jump.
  const offset = useRef(null);
  const width = useRef(null);

  const widthAt = (event) =>
    side === "left"
      ? event.clientX - offset.current
      : window.innerWidth - event.clientX - offset.current;

  const finish = () => {
    if (offset.current === null) return;

    offset.current = null;
    delete document.documentElement.dataset.resizing;

    onResize(width.current, true);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      data-side={side}
      className={`resize-handle ${className}`}
      onPointerDown={(event) => {
        if (event.button !== 0) return;

        event.currentTarget.setPointerCapture(event.pointerId);

        const edge =
          event.currentTarget.parentElement.getBoundingClientRect();

        offset.current =
          side === "left"
            ? event.clientX - edge.right
            : edge.left - event.clientX;

        width.current = widthAt(event);
        document.documentElement.dataset.resizing = "true";
      }}
      onPointerMove={(event) => {
        if (offset.current === null) return;

        width.current = widthAt(event);
        onResize(width.current, false);
      }}
      onPointerUp={finish}
      onLostPointerCapture={finish}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        const wider = side === "left" ? "ArrowRight" : "ArrowLeft";
        const narrower =
          side === "left" ? "ArrowLeft" : "ArrowRight";

        const change = {
          [wider]: STEP,
          [narrower]: -STEP,
          Home: -Infinity,
          End: Infinity,
        }[event.key];

        if (!change) return;

        event.preventDefault();
        onStep(change);
      }}
    />
  );
}
