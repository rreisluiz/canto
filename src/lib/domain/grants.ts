import type { AccessArea, AccessLevel } from "./access";

// "Quem pode o quê": what the technical admin can give besides a role. Only
// the levels that change something in the database are offered (each one is a
// `has_grant` in a policy or helper), so the screen never promises an access
// that does nothing.

export const AREA_LEVELS: Record<AccessArea, readonly AccessLevel[]> = {
  agenda: ["edit"],
  celebrations: ["edit"],
  sermon: ["edit"],
  schedules: ["edit"],
  repertoire: ["edit"],
  communication: ["edit"],
  texts: ["edit", "publish"],
  people: ["view", "edit"],
};

/** The level to propose for an area: the one asked if the area has it, or its first. */
export function levelFor(area: AccessArea, level: AccessLevel): AccessLevel {
  return AREA_LEVELS[area].includes(level) ? level : AREA_LEVELS[area][0];
}
