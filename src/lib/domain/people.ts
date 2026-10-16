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
