/** The first word of a person's name, for short greetings ("Ana Lúcia Souza" → "Ana"). */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}
