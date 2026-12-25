import { searchPattern } from "../chat/searchPattern.js";

export const countChats = (count) => `${count} chat${count === 1 ? "" : "s"}`;

/*
 * Whether the text is the name of the project. Upper case, Persian or
 * Arabic letters, and spaces may differ, because they are easy to type
 * differently and never make it another name.
 */
export function isProjectName(text, name) {
  if (typeof text !== "string" || !text.trim()) return false;

  const pattern = searchPattern(name.normalize());

  return new RegExp(`^${pattern}$`, "iu").test(text.normalize().trim());
}

/*
 * Checks a request to delete a project with its chats, for good.
 *
 *   project    { name, chatCount } as it is in the database
 *   confirmed  { name, chatCount } that the person agreed to. The name
 *              is only needed when there are chats
 *
 * Returns null, or { status, problem } when nothing may be deleted.
 */
export function checkDeletion(project, confirmed) {
  const { name, chatCount } = confirmed || {};

  if (!Number.isInteger(chatCount)) {
    return {
      status: 400,
      problem:
        "Nothing was deleted, because the number of chats was not confirmed. Reload the page and try again.",
    };
  }

  if (chatCount !== project.chatCount) {
    return {
      status: 409,
      problem: `Nothing was deleted. This project has ${countChats(project.chatCount)} now, not ${chatCount}. Check it and confirm again.`,
    };
  }

  if (chatCount > 0 && !isProjectName(name, project.name)) {
    return {
      status: 400,
      problem: `Nothing was deleted. The name does not match "${project.name}".`,
    };
  }

  return null;
}
