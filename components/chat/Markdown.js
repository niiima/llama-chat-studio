import { memo } from "react";

import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";

import {
  getDirection,
  rehypeTextDirection,
} from "../../lib/chat/textDirection";

import CopyButton from "./CopyButton";
import RemoteImage from "./RemoteImage";

const remarkPlugins = [remarkGfm];

const rehypePlugins = [
  rehypeTextDirection,
  // Languages it does not know stay without colors.
  rehypeHighlight,
];

function textOf(node) {
  if (node.type === "text") return node.value;

  return (node.children || []).map(textOf).join("");
}

function CodeBlock({ node, children }) {
  const classNames =
    node.children[0]?.properties?.className || [];

  const language = classNames
    .find((name) => String(name).startsWith("language-"))
    ?.slice("language-".length);

  return (
    <div
      dir="ltr"
      className="overflow-hidden rounded-lg border border-border bg-card text-left"
    >
      <div className="flex h-8 items-center justify-between border-b border-border bg-muted/60 pr-1 pl-3 text-xs text-muted-foreground">
        <span>{language || "code"}</span>

        <CopyButton
          text={textOf(node).replace(/\n$/, "")}
          label="Copy code"
        />
      </div>

      <pre className="overflow-x-auto p-3 leading-relaxed whitespace-pre">
        {children}
      </pre>
    </div>
  );
}

function Table({ dir, children }) {
  return (
    <div
      dir={dir}
      className="overflow-x-auto rounded-lg border border-border"
    >
      <table>{children}</table>
    </div>
  );
}

function Link({ href, title, children }) {
  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}

const components = {
  pre: CodeBlock,
  table: Table,
  a: Link,
  img: ({ src, alt, title }) => (
    <RemoteImage src={src} alt={alt} title={title} />
  ),
};

/*
 * keepBreaks: show single line breaks, for text that a person typed.
 */
function Markdown({ content, enabled, keepBreaks }) {
  const dir = getDirection(content) || undefined;

  if (!enabled) {
    return (
      <div
        dir={dir}
        className="leading-7 wrap-anywhere whitespace-pre-wrap"
      >
        {content}
      </div>
    );
  }

  return (
    <div
      dir={dir}
      className="chat-markdown"
      data-breaks={Boolean(keepBreaks)}
    >
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={components}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default memo(Markdown);
