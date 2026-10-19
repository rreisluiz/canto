import type { MinistryRef, MyMembership, MyPosition } from "./types";

/** A line of the welcome card: "Louvor · Vocal, Teclado" (+ "Líder"). */
export type MyMinistry = { ministry: MinistryRef; isLeader: boolean; positions: string[] };

const byName = (a: string, b: string) => a.localeCompare(b, "pt-BR");

/**
 * My ministries and groups for the welcome card: each one I belong to or have
 * a position in, once, with whether I lead it and my positions there. Both in
 * their sort order; a group (no positions) has none.
 */
export function myMinistries(
  memberships: readonly MyMembership[],
  positions: readonly MyPosition[],
): MyMinistry[] {
  const byId = new Map<string, { ministry: MinistryRef; isLeader: boolean; positions: MyPosition[] }>();
  const entry = (ministry: MinistryRef) => {
    const found = byId.get(ministry.id) ?? { ministry, isLeader: false, positions: [] };
    byId.set(ministry.id, found);
    return found;
  };
  for (const { ministry, isLeader } of memberships) {
    const found = entry(ministry);
    found.isLeader ||= isLeader;
  }
  for (const position of positions) entry(position.ministry).positions.push(position);

  return [...byId.values()]
    .sort(
      (a, b) =>
        a.ministry.sortOrder - b.ministry.sortOrder || byName(a.ministry.name, b.ministry.name),
    )
    .map(({ ministry, isLeader, positions: own }) => ({
      ministry,
      isLeader,
      positions: [...own]
        .sort((a, b) => a.sortOrder - b.sortOrder || byName(a.name, b.name))
        .map((position) => position.name),
    }));
}

/**
 * A ministry's guidelines ("Orientações", short markdown) as list items: one
 * per line, without its "- " or "* " bullet; blank lines are dropped.
 */
export function guidelineItems(markdown: string | null): string[] {
  if (!markdown) return [];
  return markdown
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*]\s+/, ""))
    .filter((line) => line !== "");
}

/** A ministry's full name for headings and formal texts: its own, or "Ministério de " + its short name. */
export function ministryFullName(ministry: { name: string; fullName: string | null }): string {
  return ministry.fullName?.trim() || `Ministério de ${ministry.name}`;
}
