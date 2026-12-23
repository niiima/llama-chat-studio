/*
 * Turns one conversation of a claude.ai export into a chat of this app.
 *
 * Anthropic does not document the format. This follows descriptions by
 * people who looked into their exports, so it expects missing fields.
 */
const ROOT = "00000000-0000-4000-8000-000000000000";

// Stands in "text" for the parts that only "content" has.
const PLACEHOLDER = /This block is not supported on your current device yet\.?/g;

const NO_TEXT = "*(This message has no text in the export.)*";

// The name shown under the answers.
export const CLAUDE = "Claude";

// MongoDB stores at most 16 MB per chat.
const MAX_BYTES = 15 * 1024 * 1024;

const LANGUAGES = {
  "text/markdown": "markdown",
  "text/html": "html",
  "image/svg+xml": "svg",
  "application/vnd.ant.mermaid": "mermaid",
  "application/vnd.ant.react": "jsx",
};

const text = (value) => (typeof value === "string" ? value : "");

const time = (value) => Date.parse(value) || 0;

const sizeOf = (chat) =>
  new TextEncoder().encode(JSON.stringify(chat)).length;

/*
 * An edited question or a repeated answer stays in the export next to
 * the new one. This keeps the versions that lead to the newest message.
 */
export function currentBranch(messages) {
  if (!messages.length) return messages;

  const byId = new Map(messages.map((message) => [message.uuid, message]));

  const newest = messages.reduce((best, message) =>
    time(message.created_at) >= time(best.created_at) ? message : best
  );

  const branch = [];
  const seen = new Set();

  for (let message = newest; ; ) {
    // Not a tree after all: better all messages than too few.
    if (!message || seen.has(message)) return messages;

    seen.add(message);
    branch.unshift(message);

    const parent = message.parent_message_uuid;

    if (parent === ROOT || (!parent && message === messages[0])) {
      return branch;
    }

    message = byId.get(parent);
  }
}

// The fence is longer than any in the code itself.
function codeBlock(code, language = "") {
  const longest = Math.max(
    2,
    ...(code.match(/`+/g) || []).map((ticks) => ticks.length)
  );
  const fence = "`".repeat(longest + 1);

  return `${fence}${language}\n${code}\n${fence}`;
}

function artifactText(input) {
  const code = text(input?.content) || text(input?.new_str);
  if (!code) return "";

  const title = text(input.title) || text(input.id) || "Artifact";
  const language = text(input.language) || LANGUAGES[input.type] || "";
  const label = text(input.content) ? title : `${title} (changed part)`;

  return `**${label}**\n\n${codeBlock(code, language)}`;
}

function attachmentsText({ attachments, files }) {
  const parts = [];
  const names = new Set();

  for (const attachment of Array.isArray(attachments) ? attachments : []) {
    const name = text(attachment?.file_name) || "Pasted text";
    const content = text(attachment?.extracted_content);

    names.add(attachment?.file_name);
    parts.push(
      content
        ? `**${name}**\n\n${codeBlock(content)}`
        : `*(File, not in the export: ${name})*`
    );
  }

  for (const file of Array.isArray(files) ? files : []) {
    if (names.has(file?.file_name)) continue;

    parts.push(
      `*(File, not in the export: ${text(file?.file_name) || "unnamed"})*`
    );
  }

  return parts;
}

function convertMessage(message) {
  const blocks = Array.isArray(message.content) ? message.content : [];
  const parts = [];
  const thoughts = [];

  for (const block of blocks) {
    if (block?.type === "text") parts.push(text(block.text));

    if (block?.type === "thinking") thoughts.push(text(block.thinking));

    if (block?.type === "tool_use" && block.name === "artifacts") {
      parts.push(artifactText(block.input));
    }
  }

  if (!parts.some((part) => part.trim())) {
    parts.push(text(message.text).replace(PLACEHOLDER, ""));
  }

  parts.push(...attachmentsText(message));

  const join = (list) =>
    list
      .map((part) => part.trim())
      .filter(Boolean)
      .join("\n\n");

  const isUser = message.sender === "human";

  return {
    role: isUser ? "user" : "assistant",
    // Kept without text too, so that both sides still take turns.
    content: join(parts) || NO_TEXT,
    reasoning: join(thoughts),
    engine: isUser ? null : CLAUDE,
    timestamp: message.created_at,
  };
}

function titleOf(conversation, messages) {
  const name = text(conversation.name).trim();
  if (name) return name.slice(0, 200);

  const first = messages.find(({ role }) => role === "user")?.content || "";
  const line = first.replace(/\s+/g, " ").trim();

  if (!line || first === NO_TEXT) return "Claude chat";

  return line.length > 60 ? `${line.slice(0, 60).trimEnd()}…` : line;
}

/*
 * Returns { chat }, or { skipped } with "empty" or "large". projectId
 * is the id of the project at Claude.
 */
export function convertChat(conversation) {
  const source = conversation.chat_messages.filter(
    (message) => message && typeof message === "object"
  );

  const messages = currentBranch(source).map(convertMessage);

  if (!messages.some(({ content }) => content !== NO_TEXT)) {
    return { skipped: "empty" };
  }

  const chat = {
    id: conversation.uuid,
    title: titleOf(conversation, messages),
    projectId: text(conversation.project_uuid) || null,
    createdAt: conversation.created_at,
    updatedAt: conversation.updated_at || conversation.created_at,
    messages,
  };

  if (sizeOf(chat) > MAX_BYTES) {
    chat.messages = messages.map((message) => ({
      ...message,
      reasoning: "",
    }));

    if (sizeOf(chat) > MAX_BYTES) return { skipped: "large" };
  }

  return { chat };
}
