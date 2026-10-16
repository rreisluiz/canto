/** The first word of a person's name, for short greetings ("Ana Lúcia Souza" → "Ana"). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}

const nameList = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

/** Names as pt-BR prose: "Pedro e Débora", "Victor, Abimael e Manu". */
export function joinNames(names: readonly string[]): string {
  return nameList.format(names);
}
