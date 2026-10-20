// "Markdown lite" for avisos and Orientações: **bold**, *italic* (or
// _italic_), links ([text](https://…) or a bare https://…) and lists
// ("- " or "1. "). Nothing else: any HTML typed by someone is shown as
// text, never run.

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Text safe inside HTML, also inside an attribute in quotes. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

// On escaped text: a link's address can't hold a space, a quote or "<".
const LINK = /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s()]+)\)/g;
const BARE_URL = /\bhttps?:\/\/[^\s<]*[^\s<.,;:!?)\]]/g;
const BOLD = /\*\*([^*\n]+?)\*\*/g;
const STAR_ITALIC = /(^|[^*\w])\*([^*\n]+?)\*(?!\w)/g;
const UNDERSCORE_ITALIC = /(^|[^_\w])_([^_\n]+?)_(?!\w)/g;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

// A placeholder no one types (a private-use character), so a link's
// address is never read as bold or italic.
const holder = (n: number) => `${n}`;

const anchor = (href: string, text: string) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

/** One line of already escaped text, with its links, bold and italic. */
function inline(escaped: string): string {
  const links: string[] = [];
  const keep = (html: string) => {
    links.push(html);
    return holder(links.length - 1);
  };
  let text = escaped
    .replace(LINK, (_, label: string, href: string) => keep(anchor(href, label)))
    .replace(BARE_URL, (href: string) => keep(anchor(href, href)));
  text = text
    .replace(BOLD, "<strong>$1</strong>")
    .replace(STAR_ITALIC, "$1<em>$2</em>")
    .replace(UNDERSCORE_ITALIC, "$1<em>$2</em>");
  return text.replace(/(\d+)/g, (_, n: string) => links[Number(n)]);
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ul" | "ol"; items: string[] };

/** The text's blocks: paragraphs (lines kept together) and lists, split by blank lines. */
function blocks(markdown: string): Block[] {
  const result: Block[] = [];
  let current: Block | null = null;
  for (const raw of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (line.trim() === "") {
      current = null;
      continue;
    }
    const bullet = BULLET.exec(line);
    const numbered = bullet ? null : NUMBERED.exec(line);
    const kind = bullet ? "ul" : numbered ? "ol" : "p";
    const content = (bullet ?? numbered)?.[1] ?? line.trim();
    if (!current || current.kind !== kind) {
      current = kind === "p" ? { kind, lines: [] } : { kind, items: [] };
      result.push(current);
    }
    if (current.kind === "p") current.lines.push(content);
    else current.items.push(content);
  }
  return result;
}

/**
 * The aviso's body as safe HTML: paragraphs (a line break inside one stays
 * a <br>), lists, **bold**, *italic*, and links that open in a new tab with
 * rel="noopener noreferrer" (only http, https and mailto). Every "<", "&"
 * or quote someone typed is escaped first, so no tag they write ever runs.
 */
export function renderMarkdownLite(markdown: string): string {
  return blocks(markdown)
    .map((block) => {
      if (block.kind === "p") {
        return `<p>${block.lines.map((line) => inline(escapeHtml(line))).join("<br>")}</p>`;
      }
      const items = block.items.map((item) => `<li>${inline(escapeHtml(item))}</li>`).join("");
      return `<${block.kind}>${items}</${block.kind}>`;
    })
    .join("");
}

/**
 * The same text without its marks, for an email's plain version and short
 * previews: "**Ensaio** às 14:30" → "Ensaio às 14:30", a link → "texto
 * (https://…)", lists as "- item" lines.
 */
export function markdownToText(markdown: string): string {
  return blocks(markdown)
    .map((block) => {
      const plain = (line: string) =>
        line
          .replace(/\[([^\]\n]+)\]\(([^\s()]+)\)/g, "$1 ($2)")
          .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
          .replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\w)/g, "$1$2")
          .replace(/(^|[^_\w])_([^_\n]+?)_(?!\w)/g, "$1$2");
      if (block.kind === "p") return block.lines.map(plain).join("\n");
      return block.items
        .map((item, i) => `${block.kind === "ol" ? `${i + 1}.` : "-"} ${plain(item)}`)
        .join("\n");
    })
    .join("\n\n");
}
