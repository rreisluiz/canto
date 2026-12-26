import { describe, expect, it } from "vitest";
import { renderEmail, whenFromNow } from "./emails";
import {
  DEFAULT_EMAIL_PREFS,
  canReceive,
  dailyBudget,
  dedupeKey,
  digestFor,
  digestKind,
  leaderSummaryFor,
  netChanges,
  parseEmailPrefs,
  urgentFor,
  type EscalaLine,
  type LogEntry,
  type Recipient,
} from "./notifications";

const at = (iso: string) => new Date(`${iso}-03:00`);
// The morning job of Thursday 29 Oct, 08:00.
const now = at("2026-10-29T08:00:00");

const celebration: EscalaLine = {
  eventId: "cel-31",
  positionId: "vocal",
  title: "Celebração",
  startsAt: at("2026-10-31T09:30:00"),
  endsAt: at("2026-10-31T12:25:00"),
  positionLabel: "Louvor · Vocal",
};
const rehearsal: EscalaLine = {
  eventId: "ensaio-30",
  positionId: "teclado",
  title: "Ensaio do louvor",
  startsAt: at("2026-10-30T19:30:00"),
  endsAt: at("2026-10-30T21:00:00"),
  positionLabel: "Louvor · Teclado",
};
const log = (line: EscalaLine, action: LogEntry["action"], hhmm: string): LogEntry => ({
  ...line,
  action,
  at: at(`2026-10-28T${hhmm}:00`),
});

const victor: Recipient = {
  personId: "victor",
  name: "Victor",
  email: "victor@canto.test",
  active: true,
  hasLogin: true,
  lastSignInAt: at("2026-10-20T10:00:00"),
  prefs: DEFAULT_EMAIL_PREFS,
};

describe("parseEmailPrefs", () => {
  it("keeps what is off and counts anything else as on", () => {
    expect(parseEmailPrefs({ lembretes: false, avisos: "x" })).toEqual({
      ...DEFAULT_EMAIL_PREFS,
      lembretes: false,
    });
    expect(parseEmailPrefs(null)).toEqual(DEFAULT_EMAIL_PREFS);
  });
});

describe("canReceive", () => {
  it("an Ativo person with an email gets every kind that is on", () => {
    expect(canReceive(victor, "digest")).toBe(true);
    expect(canReceive({ ...victor, prefs: { ...DEFAULT_EMAIL_PREFS, lembretes: false } }, "reminder")).toBe(false);
    expect(canReceive({ ...victor, prefs: { ...DEFAULT_EMAIL_PREFS, lembretes: false } }, "digest")).toBe(true);
  });

  it("turns off each kind by its own preference; the test email always goes", () => {
    const allOff = Object.fromEntries(Object.keys(DEFAULT_EMAIL_PREFS).map((k) => [k, false]));
    const off = { ...victor, prefs: allOff as Recipient["prefs"] };
    for (const kind of ["digest", "reminder", "urgent", "announcement", "leader_summary"] as const) {
      expect(canReceive(off, kind)).toBe(false);
    }
    expect(canReceive(off, "test")).toBe(true);
  });

  it("never a person without login, only invited (Convidado), deactivated or without email", () => {
    expect(canReceive({ ...victor, hasLogin: false, lastSignInAt: null }, "digest")).toBe(false);
    expect(canReceive({ ...victor, lastSignInAt: null }, "digest")).toBe(false);
    expect(canReceive({ ...victor, active: false }, "digest")).toBe(false);
    expect(canReceive({ ...victor, email: null }, "test")).toBe(false);
  });
});

describe("netChanges", () => {
  it("an escala added and removed between two digests says nothing", () => {
    const changes = netChanges([log(celebration, "added", "10:00"), log(celebration, "removed", "11:00")], new Set());
    expect(changes).toEqual({ added: [], removed: [] });
  });

  it("removed then added again is nothing either", () => {
    const current = new Set(["cel-31|vocal"]);
    expect(netChanges([log(celebration, "removed", "10:00"), log(celebration, "added", "11:00")], current)).toEqual({
      added: [],
      removed: [],
    });
  });

  it("a new one and a removed one in the same digest, in time order", () => {
    const changes = netChanges(
      [log(celebration, "added", "10:00"), log(rehearsal, "removed", "09:00")],
      new Set(["cel-31|vocal"]),
    );
    expect(changes.added.map((l) => l.eventId)).toEqual(["cel-31"]);
    expect(changes.removed.map((l) => l.eventId)).toEqual(["ensaio-30"]);
  });

  it("no log, nothing", () => {
    expect(netChanges([], new Set(["cel-31|vocal"]))).toEqual({ added: [], removed: [] });
  });
});

describe("digestFor", () => {
  it("is null when there is nothing to say", () => {
    expect(digestFor([], [], [], DEFAULT_EMAIL_PREFS, now)).toBeNull();
  });

  it("keeps new and removed escalas with Escalas on, tomorrow's with Lembretes on", () => {
    const digest = digestFor([celebration], [rehearsal], [rehearsal], DEFAULT_EMAIL_PREFS, now);
    expect(digest).toEqual({ added: [celebration], removed: [rehearsal], tomorrow: [rehearsal] });
    expect(digest && digestKind(digest)).toBe("digest");
  });

  it("Lembretes off: no 'Amanhã você serve', the digest still comes", () => {
    const prefs = { ...DEFAULT_EMAIL_PREFS, lembretes: false };
    expect(digestFor([celebration], [], [rehearsal], prefs, now)).toEqual({
      added: [celebration],
      removed: [],
      tomorrow: [],
    });
    expect(digestFor([], [], [rehearsal], prefs, now)).toBeNull();
  });

  it("only tomorrow's escalas is a reminder; past events say nothing", () => {
    const digest = digestFor([], [], [rehearsal], DEFAULT_EMAIL_PREFS, now);
    expect(digest && digestKind(digest)).toBe("reminder");
    const past = { ...celebration, startsAt: at("2026-10-24T09:30:00"), endsAt: at("2026-10-24T12:25:00") };
    expect(digestFor([past], [past], [], DEFAULT_EMAIL_PREFS, now)).toBeNull();
  });
});

describe("urgentFor", () => {
  const change = (startsAt: Date) => ({
    startsAt,
    endsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
    oldStartsAt: startsAt,
    oldEndsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
  });
  const hours = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);

  it("within 72 hours for someone serving; exactly 72 h counts, a minute more doesn't", () => {
    expect(urgentFor(change(hours(6)), ["confirmed"], now)).toBe(true);
    expect(urgentFor(change(hours(72)), ["pending"], now)).toBe(true);
    expect(urgentFor(change(new Date(hours(72).getTime() + 60 * 1000)), ["pending"], now)).toBe(false);
  });

  it("declined people don't count; nobody serving, nothing", () => {
    expect(urgentFor(change(hours(6)), ["declined"], now)).toBe(false);
    expect(urgentFor(change(hours(6)), ["declined", "pending"], now)).toBe(true);
    expect(urgentFor(change(hours(6)), [], now)).toBe(false);
  });

  it("moved from tomorrow to next month still counts (it was soon); an ended event doesn't", () => {
    expect(urgentFor({ ...change(hours(400)), oldStartsAt: hours(20), oldEndsAt: hours(21) }, ["pending"], now)).toBe(true);
    expect(urgentFor(change(hours(-5)), ["pending"], now)).toBe(false);
  });
});

describe("leaderSummaryFor", () => {
  const louvor = new Set(["vocal", "teclado"]);
  const items = [
    { id: "i1", position: 1, title: "Louvor 1", neededPositionId: "vocal" },
    { id: "i2", position: 2, title: "Oração da oferta", neededPositionId: "oracao" },
  ];
  const published = { status: "scheduled" as const, published: true, touched: true };

  it("is null when nothing is missing", () => {
    const team = [{ itemId: null, positionId: "vocal", personName: "Andréa", status: "confirmed" as const }];
    expect(leaderSummaryFor(louvor, published, items, team)).toBeNull();
  });

  it("lists the ministry's open items, pending answers and declines, not other ministries'", () => {
    const team = [
      { itemId: null, positionId: "vocal", personName: "Rennan", status: "declined" as const },
      { itemId: null, positionId: "teclado", personName: "Victor", status: "pending" as const },
      { itemId: null, positionId: "oracao", personName: "Luiz", status: "pending" as const },
    ];
    expect(leaderSummaryFor(louvor, published, items, team)).toEqual({
      open: ["Louvor 1"],
      pending: ["Victor"],
      declined: ["Rennan"],
    });
  });

  it("nothing for a draft no one touched, or a cancelled celebration", () => {
    expect(leaderSummaryFor(louvor, { ...published, published: false, touched: false }, items, [])).toBeNull();
    expect(leaderSummaryFor(louvor, { ...published, published: false }, items, [])).toEqual({
      open: ["Louvor 1"],
      pending: [],
      declined: [],
    });
    expect(leaderSummaryFor(louvor, { ...published, status: "cancelled" }, items, [])).toBeNull();
  });
});

describe("dailyBudget", () => {
  it("leaves room up to 400 a day, never below zero", () => {
    expect(dailyBudget(0)).toBe(400);
    expect(dailyBudget(399)).toBe(1);
    expect(dailyBudget(400)).toBe(0);
    expect(dailyBudget(450)).toBe(0);
    expect(dailyBudget(5, 10)).toBe(5);
  });
});

describe("dedupeKey", () => {
  it("one digest per person per day, one urgent per minute", () => {
    expect(dedupeKey.digest("victor", "2026-10-29")).toBe("digest:victor:2026-10-29");
    expect(dedupeKey.urgent("victor", "e1", "cancelled", at("2026-10-29T08:00:40"))).toBe(
      "urgent:victor:e1:cancelled:2026-10-29T11:00",
    );
  });
});

describe("renderEmail", () => {
  const appUrl = "https://canto.example";

  it("a digest: the subject with today's date, the lines, the link to the preferences", () => {
    const email = renderEmail(
      { kind: "digest", name: "Victor", digest: { added: [celebration], removed: [], tomorrow: [] } },
      { appUrl, now },
    );
    expect(email.subject).toBe("Suas escalas · quinta-feira, 29 de outubro");
    expect(email.text).toContain("sábado, 31 de outubro, 09:30 · Celebração · Louvor · Vocal");
    expect(email.text).toContain("https://canto.example/perfil#notificacoes");
    expect(email.html).toContain('href="https://canto.example/minhas-escalas"');
    expect(email.html).not.toMatch(/<img|<script/);
  });

  it("only tomorrow: 'Amanhã você serve' with tomorrow's date", () => {
    const email = renderEmail(
      { kind: "reminder", name: "Victor", digest: { added: [], removed: [], tomorrow: [rehearsal] } },
      { appUrl, now },
    );
    expect(email.subject).toBe("Amanhã você serve · sexta-feira, 30 de outubro");
  });

  it("urgent: 'Cancelado: Ensaio do louvor (hoje, 14:30)'", () => {
    const today = at("2026-10-29T14:30:00");
    const email = renderEmail(
      {
        kind: "urgent",
        name: "Victor",
        systemKind: "cancelled",
        change: {
          title: "Ensaio do louvor",
          isWorship: false,
          fixed: false,
          startsAt: today,
          endsAt: at("2026-10-29T16:00:00"),
          location: "Salão principal",
          oldStartsAt: today,
          oldEndsAt: at("2026-10-29T16:00:00"),
          oldLocation: "Salão principal",
          reason: "chuva forte",
          by: null,
        },
      },
      { appUrl, now },
    );
    expect(email.subject).toBe("Cancelado: Ensaio do louvor (hoje, 14:30)");
    expect(email.text).toContain("Motivo: chuva forte.");
  });

  it("escapes names and titles that need it (<, &)", () => {
    const email = renderEmail(
      {
        kind: "digest",
        name: "Ana <b>& Cia",
        digest: { added: [{ ...celebration, title: "Louvor & <script>" }], removed: [], tomorrow: [] },
      },
      { appUrl, now },
    );
    expect(email.html).toContain("Olá, Ana &lt;b&gt;&amp; Cia!");
    expect(email.html).toContain("Louvor &amp; &lt;script&gt;");
    expect(email.html).not.toContain("<script>");
    expect(email.text).toContain("Olá, Ana <b>& Cia!");
  });

  it("an aviso keeps its markdown as safe HTML and plain text", () => {
    const email = renderEmail(
      { kind: "announcement", name: "Victor", title: "Roupa clara", body: "Venham de **roupa clara**." },
      { appUrl, now },
    );
    expect(email.subject).toBe("Aviso: Roupa clara");
    expect(email.html).toContain("<strong>roupa clara</strong>");
    expect(email.text).toContain("Venham de roupa clara.");
  });

  it("the leaders' summary: 'Falta para sábado · Louvor'", () => {
    const email = renderEmail(
      {
        kind: "leader_summary",
        name: "Andréa",
        ministry: "Louvor",
        event: { id: "cel-31", title: "Celebração", startsAt: celebration.startsAt },
        summary: { open: ["Louvor 1"], pending: ["Victor"], declined: [] },
      },
      { appUrl, now },
    );
    expect(email.subject).toBe("Falta para sábado · Louvor");
    expect(email.text).toContain("- Louvor 1");
    expect(email.text).not.toContain("Recusaram");
    expect(email.html).toContain("/gestao/programacao/cel-31");
  });
});

describe("whenFromNow", () => {
  it("says hoje, amanhã, or the date", () => {
    expect(whenFromNow(at("2026-10-29T14:30:00"), now)).toBe("hoje, 14:30");
    expect(whenFromNow(at("2026-10-30T09:30:00"), now)).toBe("amanhã, 09:30");
    expect(whenFromNow(at("2026-10-31T09:30:00"), now)).toBe("sábado, 31 de outubro, 09:30");
  });
});
