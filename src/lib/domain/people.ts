/** The first word of a person's name, for short greetings ("Ana Lúcia Souza" → "Ana"). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}

const nameList = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

/** Names as pt-BR prose: "Pedro e Débora", "Victor, Abimael e Manu". */
export function joinNames(names: readonly string[]): string {
  return nameList.format(names);
}

/**
 * `joinNames` in pieces, so each name can be styled on its own (e.g. my name
 * highlighted). Each piece is a name (`nameIndex` = its place in `names`) or
 * the text between names (`nameIndex` null): "Pedro", " e ", "Débora".
 */
export function joinNameParts(
  names: readonly string[],
): { text: string; nameIndex: number | null }[] {
  let next = 0;
  return nameList
    .formatToParts(names)
    .map((part) =>
      part.type === "element"
        ? { text: part.value, nameIndex: next++ }
        : { text: part.value, nameIndex: null },
    );
}

/** Text for search: lower case, without accents or outer spaces ("Débora " → "debora"). */
export function searchKey(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/**
 * True when every word typed is somewhere in the name, ignoring accents and
 * case: "debora" finds "Débora", "ana luc" finds "Ana Lúcia". A blank search
 * matches everyone.
 */
export function matchesSearch(name: string, query: string): boolean {
  const key = searchKey(name);
  return searchKey(query)
    .split(/\s+/)
    .every((word) => key.includes(word));
}

/** The people whose name matches the search, in alphabetical order (pt-BR). */
export function searchPeople<T extends { name: string }>(people: readonly T[], query: string): T[] {
  return people
    .filter((p) => matchesSearch(p.name, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** A name for comparing people: no accents, lower case, single spaces ("Andréa  Lima" → "andrea lima"). */
export function normalizeName(name: string): string {
  return searchKey(name).replace(/\s+/g, " ");
}

/**
 * The people with the same name as `name` once normalized ("Andrea" and
 * "Andréa"), for the warning "Já existe 'Andréa'" (it never blocks).
 * `exceptId` leaves out the person being edited. A blank name finds nobody.
 */
export function findSimilarNames<P extends { id: string; name: string }>(
  name: string,
  people: readonly P[],
  exceptId: string | null = null,
): P[] {
  const key = normalizeName(name);
  if (key === "") return [];
  return people.filter((p) => p.id !== exceptId && normalizeName(p.name) === key);
}

/**
 * Up to two letters for a person without a photo: the first letters of the
 * first and last words ("Ana Lúcia Souza" → "AS", "Beatriz" → "B").
 */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toLocaleUpperCase("pt-BR");
}

/** Where the app serves a person's photo (`people.photo_path`, see /fotos). */
export function photoUrl(path: string): string {
  return `/fotos/${path}`;
}

/**
 * A Brazilian phone without the country code: DDD + number (10 or 11
 * digits), or null. With "+", only +55 is Brazilian (like `buildWaMeUrl`).
 */
function nationalDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return /^55\d{10,11}$/.test(digits) ? digits.slice(2) : null;
  const national = digits.replace(/^0+/, "").replace(/^55(?=\d{10,11}$)/, "");
  return national.length === 10 || national.length === 11 ? national : null;
}

/**
 * A phone written the usual way, "(11) 98877-4410" or "(11) 3456-7890";
 * anything else (abroad, too short) stays as typed, trimmed.
 */
export function formatPhone(phone: string): string {
  const national = nationalDigits(phone);
  if (!national) return phone.trim();
  const local = national.slice(2);
  return `(${national.slice(0, 2)}) ${local.slice(0, -4)}-${local.slice(-4)}`;
}

/**
 * A phone for lists, its middle hidden: "(11) 9····-4410". Only the last 4
 * digits show for a number that isn't DDD + number.
 */
export function maskPhone(phone: string): string {
  const national = nationalDigits(phone);
  const digits = phone.replace(/\D/g, "");
  if (!national) return digits.length >= 4 ? `····-${digits.slice(-4)}` : "····";
  return `(${national.slice(0, 2)}) ${national[2]}····-${national.slice(-4)}`;
}

/** Someone's access to the app: Sem acesso, Convidado (never signed in), Ativo. */
export type PersonAccess = "none" | "invited" | "active";

/**
 * A person's access: no login → Sem acesso; a login that never signed in
 * (an invite, or a login made in the dashboard) → Convidado; signed in at
 * least once → Ativo.
 */
export function personAccessState(
  person: { hasLogin: boolean },
  lastSignInAt: Date | null,
): PersonAccess {
  if (!person.hasLogin) return "none";
  return lastSignInAt === null ? "invited" : "active";
}

/** The Acesso filter of Pessoas: Todas · Com acesso · Convidadas · Sem acesso · Desativadas. */
export type AccessFilter = "all" | PersonAccess | "inactive";

export const ACCESS_FILTERS: readonly AccessFilter[] = [
  "all",
  "active",
  "invited",
  "none",
  "inactive",
];

/** What the Pessoas list filters on. */
export type ListedPerson = {
  name: string;
  active: boolean;
  access: PersonAccess;
  /** Ministries and groups they belong to (a membership or a position). */
  ministryIds: readonly string[];
  /** Also found by these words: their ministries and positions. */
  words?: readonly string[];
};

const inAccess = (person: ListedPerson, access: AccessFilter) =>
  access === "inactive"
    ? !person.active
    : person.active && (access === "all" || person.access === access);

/**
 * Pessoas' list: the people whose name, ministry or position matches the
 * search (`matchesSearch`), the
 * ministry or group (null = any) and the access filter, alphabetical.
 * "Todas" and the access states count active people only; deactivated
 * people show only under "Desativadas".
 */
export function filterPeople<P extends ListedPerson>(
  people: readonly P[],
  filters: { query: string; ministryId: string | null; access: AccessFilter },
): P[] {
  const listed = people.filter(
    (p) =>
      (filters.ministryId === null || p.ministryIds.includes(filters.ministryId)) &&
      inAccess(p, filters.access),
  );
  return searchPeople(listed, "").filter((p) =>
    [p.name, ...(p.words ?? [])].some((text) => matchesSearch(text, filters.query)),
  );
}

/** How many people each access filter would show, with the same search and ministry. */
export function accessCounts(
  people: readonly ListedPerson[],
  filters: { query: string; ministryId: string | null },
): Record<AccessFilter, number> {
  return Object.fromEntries(
    ACCESS_FILTERS.map((access) => [access, filterPeople(people, { ...filters, access }).length]),
  ) as Record<AccessFilter, number>;
}

/** Side of a person's photo, in pixels: a 256 px square is sharp at 96 px on any phone. */
export const PHOTO_SIDE = 256;

/**
 * The centred square of a photo (portrait or landscape), where the avatar
 * is cut from before it is shrunk to `PHOTO_SIDE`.
 */
export function squareCrop(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}
