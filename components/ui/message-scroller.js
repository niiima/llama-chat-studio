import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { cn } from "cn"
import { ArrowDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

/*
 * Same parts and looks as shadcn's message-scroller, but the
 * scrolling itself is done here instead of with @shadcn/react.
 *
 * The list follows new text while the reader is at the end, and
 * stays where it is as soon as they scroll up.
 *
 * target: { messageId }, a message to show instead of the end. A new
 * object shows it again. Messages are found by data-message-id.
 */

const END_THRESHOLD = 48

const ScrollerContext = createContext(null)

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect

function useMessageScroller() {
  return useContext(ScrollerContext)
}

function MessageScroller({ className, target, ...props }) {
  const viewportRef = useRef(null)
  const contentRef = useRef(null)
  const followRef = useRef(true)
  const lastTopRef = useRef(0)
  const [atEnd, setAtEnd] = useState(true)

  const scrollToEnd = useCallback(() => {
    const viewport = viewportRef.current

    followRef.current = true
    setAtEnd(true)

    if (viewport) viewport.scrollTop = viewport.scrollHeight
  }, [])

  const onScroll = useCallback(() => {
    const viewport = viewportRef.current
    const top = viewport.scrollTop
    const isAtEnd =
      viewport.scrollHeight - top - viewport.clientHeight < END_THRESHOLD

    // Only the reader scrolls up; growing text never does.
    if (isAtEnd) followRef.current = true
    else if (top < lastTopRef.current) followRef.current = false

    lastTopRef.current = top
    setAtEnd(isAtEnd || followRef.current)
  }, [])

  // Lets go at once, also when text arrives between two scroll events.
  const onWheel = useCallback((event) => {
    const { scrollHeight, clientHeight } = viewportRef.current

    if (event.deltaY < 0 && scrollHeight > clientHeight) {
      followRef.current = false
    }
  }, [])

  useIsomorphicLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      if (followRef.current) scrollToEnd()
      else onScroll()
    })

    observer.observe(contentRef.current)
    observer.observe(viewportRef.current)
    scrollToEnd()

    return () => observer.disconnect()
  }, [scrollToEnd, onScroll])

  useIsomorphicLayoutEffect(() => {
    const element =
      target &&
      contentRef.current.querySelector(
        `[data-message-id="${CSS.escape(target.messageId)}"]`
      )

    if (!element) return

    followRef.current = false
    element.scrollIntoView({ block: "start" })
    onScroll()

    element.animate(
      [{ backgroundColor: "rgb(250 204 21 / 0.18)" }, {}],
      { duration: 2500, easing: "ease-in" }
    )
  }, [target, onScroll])

  const value = useMemo(
    () => ({ viewportRef, contentRef, atEnd, scrollToEnd, onScroll, onWheel }),
    [atEnd, scrollToEnd, onScroll, onWheel]
  )

  return (
    <ScrollerContext.Provider value={value}>
      <div
        data-slot="message-scroller"
        className={cn(
          "group/message-scroller relative flex size-full min-h-0 flex-col overflow-hidden",
          className
        )}
        {...props}
      />
    </ScrollerContext.Provider>
  )
}

function MessageScrollerViewport({ className, ...props }) {
  const { viewportRef, onScroll, onWheel } = useMessageScroller()

  return (
    <div
      ref={viewportRef}
      data-slot="message-scroller-viewport"
      tabIndex={0}
      role="region"
      aria-label="Messages"
      onScroll={onScroll}
      onWheel={onWheel}
      className={cn(
        "size-full min-h-0 min-w-0 overflow-y-auto overscroll-contain outline-none [scrollbar-gutter:stable] [scrollbar-width:thin]",
        className
      )}
      {...props}
    />
  )
}

function MessageScrollerContent({ className, ...props }) {
  const { contentRef } = useMessageScroller()

  return (
    <div
      ref={contentRef}
      data-slot="message-scroller-content"
      className={cn("flex h-max min-h-full flex-col gap-6", className)}
      {...props}
    />
  )
}

function MessageScrollerButton({
  className,
  variant = "secondary",
  size = "icon-sm",
  ...props
}) {
  const { atEnd, scrollToEnd } = useMessageScroller()

  return (
    <Button
      type="button"
      data-slot="message-scroller-button"
      data-active={!atEnd}
      tabIndex={atEnd ? -1 : 0}
      aria-hidden={atEnd}
      aria-label="Scroll to end"
      title="Scroll to end"
      variant={variant}
      size={size}
      onClick={scrollToEnd}
      className={cn(
        "absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border-border bg-background text-foreground transition-[translate,scale,opacity] duration-200 hover:bg-muted data-[active=false]:pointer-events-none data-[active=false]:translate-y-full data-[active=false]:scale-95 data-[active=false]:opacity-0",
        className
      )}
      {...props}
    >
      <ArrowDownIcon />
    </Button>
  )
}

export {
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerButton,
  useMessageScroller,
}
