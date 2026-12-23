/*
 * What a project can look like, used by the picker and to check
 * what the API is sent. Every icon needs a drawing in
 * components/Sidebar/ProjectIcon.js.
 */
export const PROJECT_COLORS = {
  green: "#4ade80",
  teal: "#2dd4bf",
  blue: "#60a5fa",
  purple: "#c084fc",
  pink: "#f472b6",
  red: "#f87171",
  orange: "#fb923c",
  amber: "#fbbf24",
};

// Icon: the color it starts with.
export const PROJECT_ICONS = {
  cloud: "green",
  moon: "green",
  target: "purple",
  gift: "amber",
  key: "blue",
  speaker: "blue",
  globe: "pink",
  chart: "orange",
  people: "orange",
  send: "green",
  bug: "blue",
  document: "blue",
  code: "teal",
  book: "amber",
  briefcase: "orange",
  study: "purple",
  home: "green",
  heart: "red",
  music: "pink",
  camera: "teal",
  palette: "purple",
  lab: "teal",
  cart: "red",
  star: "amber",
};

export const DEFAULT_ICON = "cloud";

export const MAX_NAME_LENGTH = 60;

/*
 * Instructions are sent with every message and are never trimmed,
 * so they must leave room for the conversation.
 */
export const MAX_INSTRUCTIONS_LENGTH = 6000;
