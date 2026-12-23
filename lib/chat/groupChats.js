import moment from "moment";

function dayGroup(date, now) {
  const today = moment(now).startOf("day");
  const day = moment(date).startOf("day");
  const age = today.diff(day, "days");

  if (age <= 0) return "Today";
  if (age === 1) return "Yesterday";
  if (age <= 7) return "Last 7 days";
  if (age <= 30) return "Last 30 days";

  return day.format("MMMM YYYY");
}

/*
 * Sorts chats for the sidebar: pinned ones first, then by the day
 * they were last used. Returns [{ name, chats }].
 */
export function groupChats(chats, now = new Date()) {
  const groups = new Map();

  const add = (name, chat) => {
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(chat);
  };

  const sorted = [...chats].sort(
    (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
  );

  for (const chat of sorted) {
    if (chat.pinned) add("Pinned", chat);
  }

  for (const chat of sorted) {
    if (!chat.pinned) add(dayGroup(chat.updatedAt, now), chat);
  }

  return [...groups].map(([name, items]) => ({
    name,
    chats: items,
  }));
}
