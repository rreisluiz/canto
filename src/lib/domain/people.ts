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
