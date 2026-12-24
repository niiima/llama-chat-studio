import { groupChats } from "./groupChats.js";

/*
 * Splits the chats for the sidebar.
 *
 *   branches  each project with its chats, pinned ones first
 *   groups    the chats without a project, see groupChats
 *
 * isFiltered: the chats are a search or the archive, so projects
 * without any of them are left out.
 */
export function projectTree(
  chats,
  projects,
  { isFiltered = false, now = new Date() } = {}
) {
  const members = new Map(
    projects.map((project) => [project._id, []])
  );
  const loose = [];

  // A chat of a project that is not there counts as loose.
  for (const chat of chats) {
    (members.get(chat.projectId) || loose).push(chat);
  }

  const branches = projects.map((project) => ({
    project,
    chats: groupChats(members.get(project._id), now).flatMap(
      (group) => group.chats
    ),
  }));

  return {
    branches: isFiltered
      ? branches.filter((branch) => branch.chats.length > 0)
      : branches,
    groups: groupChats(loose, now),
  };
}
