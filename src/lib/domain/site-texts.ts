/** The texts of the public pages people edit in Configurações (table `site_texts`). */
export const SITE_TEXT_KEYS = [
  "slogan",
  "about_title",
  "about_intro",
  "about_1_title",
  "about_1",
  "about_2_title",
  "about_2",
  "about_3_title",
  "about_3",
  "about_4_title",
  "about_4",
  "diary_intro",
  "service_time",
  "address",
  "map_url",
  "instagram",
  "comments_open",
] as const;

export type SiteTextKey = (typeof SITE_TEXT_KEYS)[number];
export type SiteTexts = Record<SiteTextKey, string>;

export const NO_SITE_TEXTS = Object.fromEntries(SITE_TEXT_KEYS.map((key) => [key, ""])) as SiteTexts;

/** The rows as one object; a missing row is an empty text. */
export function toSiteTexts(rows: readonly { key: string; body: string }[]): SiteTexts {
  const byKey = new Map(rows.map((row) => [row.key, row.body.trim()]));
  return Object.fromEntries(
    SITE_TEXT_KEYS.map((key) => [key, byKey.get(key) ?? ""]),
  ) as SiteTexts;
}

/** The parts of "Como é uma celebração" that have a text. */
export function aboutParts(texts: SiteTexts): { title: string; body: string }[] {
  return ([1, 2, 3, 4] as const)
    .map((n) => ({ title: texts[`about_${n}_title`], body: texts[`about_${n}`] }))
    .filter((part) => part.body !== "");
}

/** Where "Como chegar" goes: the map's link, or a search for the address; null hides it. */
export function mapHref(texts: Pick<SiteTexts, "address" | "map_url">): string | null {
  if (texts.map_url.startsWith("https://")) return texts.map_url;
  if (texts.address === "") return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(texts.address)}`;
}

/** The account written as "@name", "name" or its link; null when it isn't one. */
export function instagramAccount(text: string): { name: string; href: string } | null {
  const name = /^(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/|@)?([\w.]{1,30})\/?(?:\?.*)?$/i.exec(
    text.trim(),
  )?.[1];
  return name ? { name: `@${name}`, href: `https://www.instagram.com/${name}/` } : null;
}
