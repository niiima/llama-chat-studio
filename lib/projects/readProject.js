import {
  MAX_INSTRUCTIONS_LENGTH,
  MAX_NAME_LENGTH,
  PROJECT_COLORS,
  PROJECT_ICONS,
} from "./projectOptions.js";

/*
 * Checks the project fields in a request body. Fields that are
 * not there are left out. Returns { fields } or { problem }.
 */
export function readProject(body) {
  const fields = {};
  const { name, icon, color, instructions } = body || {};

  if (name !== undefined) {
    const trimmed = typeof name === "string" ? name.trim() : "";

    if (!trimmed) return { problem: "A project needs a name" };

    if (trimmed.length > MAX_NAME_LENGTH) {
      return { problem: "The project name is too long" };
    }

    fields.name = trimmed;
  }

  if (icon !== undefined) {
    if (!Object.hasOwn(PROJECT_ICONS, icon)) {
      return { problem: "Unknown project icon" };
    }

    fields.icon = icon;
  }

  if (color !== undefined) {
    if (!Object.hasOwn(PROJECT_COLORS, color)) {
      return { problem: "Unknown project color" };
    }

    fields.color = color;
  }

  if (instructions !== undefined) {
    if (typeof instructions !== "string") {
      return { problem: "Instructions must be text" };
    }

    if (instructions.trim().length > MAX_INSTRUCTIONS_LENGTH) {
      return { problem: "The project instructions are too long" };
    }

    fields.instructions = instructions.trim();
  }

  return { fields };
}
