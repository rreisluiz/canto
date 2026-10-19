import { describe, it, expect } from "vitest";
import { eventHighlights, highlightLines, type SermonAssignment } from "./highlights";
import type { AssignmentStatus } from "./types";

const preacher = (personName: string, status: AssignmentStatus = "confirmed"): SermonAssignment => ({
  personId: personName.toLowerCase(),
  personName,
  status,
});
const event = (
  messageTheme: string | null,
  worshipGroup: string | null = null,
  worshipFormat: string | null = null,
) => ({ messageTheme, worshipGroup, worshipFormat });
const lines = (...args: Parameters<typeof eventHighlights>) => highlightLines(eventHighlights(...args));

describe("eventHighlights and highlightLines", () => {
  it("31 Oct: preacher with theme, group with format", () => {
    expect(
      lines(event("A graça que sustenta", "Ministério EON", "Acústico"), [preacher("Alexandre")]),
    ).toEqual(["Mensagem com Alexandre — A graça que sustenta", "Louvor com Ministério EON · Acústico"]);
  });

  it("joins two preachers in the order given", () => {
    expect(lines(event(null), [preacher("Pedro"), preacher("Débora", "pending")])).toEqual([
      "Mensagem com Pedro e Débora",
    ]);
  });

  it("shows the preacher without a theme", () => {
    expect(lines(event("  "), [preacher("Alexandre")])).toEqual(["Mensagem com Alexandre"]);
  });

  it("shows the theme while nobody is assigned yet", () => {
    expect(lines(event("A graça que sustenta"), [])).toEqual(["Mensagem — A graça que sustenta"]);
  });

  it("leaves out a declined preacher, and counts a person once", () => {
    expect(
      lines(event(null), [preacher("Alexandre", "declined"), preacher("Luiz"), preacher("Luiz")]),
    ).toEqual(["Mensagem com Luiz"]);
    expect(eventHighlights(event(null), [preacher("Alexandre", "declined")]).message).toBeNull();
  });

  it("shows only the group, or only the format", () => {
    expect(lines(event(null, "Ministério EON"), [])).toEqual(["Louvor com Ministério EON"]);
    expect(lines(event(null, null, "Acústico"), [])).toEqual(["Louvor · Acústico"]);
  });

  it("gives no lines when nothing is set", () => {
    expect(eventHighlights(event(null), [])).toEqual({ message: null, worship: null });
    expect(lines(event(null), [])).toEqual([]);
  });

  it("keeps the preachers' ids, so my own name can be highlighted", () => {
    expect(eventHighlights(event(null), [preacher("Luiz")]).message?.preachers).toEqual([
      { personId: "luiz", personName: "Luiz" },
    ]);
  });
});
