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
