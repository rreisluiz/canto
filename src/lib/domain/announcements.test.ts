import { describe, expect, it } from "vitest";
import {
  announcementProblem,
  announcementState,
  announcementVisibleTo,
  defaultExpiry,
  estimateReach,
  isForMe,
  isLive,
  parseSystemChange,
  publishedAgo,
  sortAnnouncements,
  systemAnnouncementText,
  systemAudience,
  unreadCount,
  type Announcement,
  type EventChange,
  type ReachCounts,
  type SystemChange,
} from "./announcements";

const at = (iso: string) => new Date(`${iso}-03:00`);
const now = at("2026-10-26T09:00:00");

const aviso = (over: Partial<Announcement> = {}): Announcement => ({
  id: "a1",
  title: "Ensaio geral",
  body: "",
  audience: "members",
  source: "manual",
  systemKind: null,
  change: null,
  eventId: null,
  publishAt: at("2026-10-25T10:00:00"),
  expiresAt: null,
  pinned: false,
  hiddenAt: null,
  createdBy: "debora",
  targets: [],
  ...over,
});

// Victor: Louvor, with an escala on the 31 Oct celebration.
const victor = { personId: "victor", ministryIds: ["louvor"], eventIds: ["cel-31"] };
const nicolas = { personId: "nicolas", ministryIds: [], eventIds: [] };

describe("isLive", () => {
  it("is live once published, until it expires, unless hidden", () => {
    expect(isLive(aviso(), now)).toBe(true);
    expect(isLive(aviso({ publishAt: at("2026-10-26T09:01:00") }), now)).toBe(false);
    expect(isLive(aviso({ publishAt: now }), now)).toBe(true);
    expect(isLive(aviso({ expiresAt: now }), now)).toBe(false);
    expect(isLive(aviso({ expiresAt: at("2026-10-26T09:01:00") }), now)).toBe(true);
    expect(isLive(aviso({ hiddenAt: now }), now)).toBe(false);
  });
});

describe("isForMe and announcementVisibleTo", () => {
  const louvor = aviso({ audience: "targeted", targets: [{ kind: "ministry", id: "louvor" }] });
  const recepcao = aviso({ audience: "targeted", targets: [{ kind: "ministry", id: "recepcao" }] });

  it("a Louvor aviso is for Victor, a Recepção one isn't", () => {
    expect(isForMe(victor, louvor)).toBe(true);
    expect(isForMe(victor, recepcao)).toBe(false);
    expect(announcementVisibleTo(victor, louvor, now)).toBe(true);
    expect(announcementVisibleTo(victor, recepcao, now)).toBe(false);
  });

  it("reaches Nicolas when it names him", () => {
    const toNicolas = aviso({ audience: "targeted", targets: [{ kind: "person", id: "nicolas" }] });
    expect(announcementVisibleTo(nicolas, toNicolas, now)).toBe(true);
    expect(announcementVisibleTo(victor, toNicolas, now)).toBe(false);
  });

  it("reaches an event's team as it is now, also an escala made after the aviso", () => {
    const team = aviso({ audience: "targeted", targets: [{ kind: "event", id: "cel-31" }] });
    expect(announcementVisibleTo(nicolas, team, now)).toBe(false);
    const nicolasLater = { ...nicolas, eventIds: ["cel-31"] };
    expect(announcementVisibleTo(nicolasLater, team, now)).toBe(true);
  });

  it("Público reaches a visitor, Membros and Direcionado don't", () => {
    expect(announcementVisibleTo(null, aviso({ audience: "public" }), now)).toBe(true);
    expect(announcementVisibleTo(null, aviso(), now)).toBe(false);
    expect(announcementVisibleTo(null, louvor, now)).toBe(false);
    expect(isForMe(null, louvor)).toBe(false);
  });

  it("Membros and Público are never 'Para você'", () => {
    expect(isForMe(victor, aviso())).toBe(false);
    expect(isForMe(victor, aviso({ audience: "public" }))).toBe(false);
  });

  it("an expired or scheduled aviso is seen by nobody here", () => {
    expect(announcementVisibleTo(victor, aviso({ expiresAt: at("2026-10-26T08:00:00") }), now)).toBe(
      false,
    );
    expect(announcementVisibleTo(victor, aviso({ publishAt: at("2026-10-27T08:00:00") }), now)).toBe(
      false,
    );
  });
});

describe("sortAnnouncements", () => {
  it("puts pinned first, then Para você, then the newest", () => {
    const list = [
      aviso({ id: "old", publishAt: at("2026-10-20T10:00:00") }),
      aviso({
        id: "mine",
        audience: "targeted",
        targets: [{ kind: "ministry", id: "louvor" }],
        publishAt: at("2026-10-21T10:00:00"),
      }),
      aviso({ id: "new", publishAt: at("2026-10-25T10:00:00") }),
      aviso({ id: "pinned", pinned: true, publishAt: at("2026-10-01T10:00:00") }),
    ];
    expect(sortAnnouncements(list, victor).map((a) => a.id)).toEqual(["pinned", "mine", "new", "old"]);
    expect(sortAnnouncements([], victor)).toEqual([]);
  });
});

describe("unreadCount", () => {
  const list = [
    aviso({ publishAt: at("2026-10-24T10:00:00") }),
    aviso({ publishAt: at("2026-10-25T10:00:00") }),
    aviso({ publishAt: at("2026-10-25T11:00:00"), createdBy: "victor" }),
  ];
  it("counts what was published after I last opened Avisos, never my own", () => {
    expect(unreadCount(list, null, "victor")).toBe(2);
    expect(unreadCount(list, at("2026-10-24T10:00:00"), "victor")).toBe(1);
    expect(unreadCount(list, at("2026-10-25T10:00:00"), "victor")).toBe(0);
    expect(unreadCount([], null, "victor")).toBe(0);
  });
});

describe("defaultExpiry", () => {
  it("is the linked event's end, or none", () => {
    const endsAt = at("2026-10-31T12:25:00");
    expect(defaultExpiry({ endsAt })).toEqual(endsAt);
    expect(defaultExpiry(null)).toBeNull();
  });
});

const rehearsal: SystemChange = {
  title: "Ensaio do louvor",
  isWorship: false,
  fixed: false,
  startsAt: at("2026-10-31T14:30:00"),
  endsAt: at("2026-10-31T16:00:00"),
  location: "Salão principal",
  oldStartsAt: at("2026-10-31T14:30:00"),
  oldEndsAt: at("2026-10-31T16:00:00"),
  oldLocation: "Salão principal",
  reason: "chuva forte",
  by: null,
};

describe("systemAnnouncementText", () => {
  it("cancelled: when, where and why", () => {
    expect(systemAnnouncementText("cancelled", rehearsal)).toEqual({
      title: "Cancelado: Ensaio do louvor",
      body: "Sábado, 31 de outubro, 14:30 · Salão principal. Motivo: chuva forte.",
    });
  });

  it("a Saturday without celebration", () => {
    const celebration: SystemChange = {
      ...rehearsal,
      title: "Celebração",
      isWorship: true,
      fixed: true,
      startsAt: at("2026-11-07T09:30:00"),
      reason: "acampamento",
    };
    expect(systemAnnouncementText("cancelled", celebration)).toEqual({
      title: "Celebração de 7 de novembro: sem celebração neste sábado",
      body: "Acampamento.",
    });
  });

  it("rescheduled on the same day says from and to", () => {
    const later = { ...rehearsal, startsAt: at("2026-10-31T15:00:00"), reason: null };
    expect(systemAnnouncementText("rescheduled", later)).toEqual({
      title: "Horário alterado: Ensaio do louvor",
      body: "Sábado, 31 de outubro: de 14:30 para 15:00 · Salão principal.",
    });
  });

  it("rescheduled to another day and place", () => {
    const meeting: SystemChange = {
      ...rehearsal,
      title: "Reunião de líderes",
      startsAt: at("2026-10-28T19:30:00"),
      endsAt: at("2026-10-28T21:00:00"),
      location: "Sala 2",
      oldStartsAt: at("2026-10-21T19:30:00"),
      oldEndsAt: at("2026-10-21T21:00:00"),
      oldLocation: "Salão principal",
      reason: null,
    };
    expect(systemAnnouncementText("rescheduled", meeting).body).toBe(
      "Mudou para quarta-feira, 28 de outubro, 19:30 · Sala 2 (antes: quarta-feira, 21 de outubro, 19:30 · Salão principal).",
    );
    const samePlace = { ...meeting, oldLocation: "Sala 2" };
    expect(systemAnnouncementText("rescheduled", samePlace).body).toBe(
      "Mudou para quarta-feira, 28 de outubro, 19:30 · Sala 2 (antes: quarta-feira, 21 de outubro, 19:30).",
    );
  });

  it("moved: the new place and the old one", () => {
    expect(systemAnnouncementText("moved", { ...rehearsal, location: "Sala 2" })).toEqual({
      title: "Local alterado: Ensaio do louvor",
      body: "Agora em Sala 2 (antes: Salão principal) · sábado, 31 de outubro, 14:30.",
    });
    expect(systemAnnouncementText("moved", { ...rehearsal, location: null }).body).toBe(
      "Agora sem local definido (antes: Salão principal) · sábado, 31 de outubro, 14:30.",
    );
  });

  it("reactivated and deleted", () => {
    expect(systemAnnouncementText("reactivated", { ...rehearsal, reason: null })).toEqual({
      title: "Reativado: Ensaio do louvor",
      body: "Volta a acontecer: sábado, 31 de outubro, 14:30 · Salão principal.",
    });
    expect(systemAnnouncementText("deleted", rehearsal)).toEqual({
      title: "Desmarcado: Ensaio do louvor",
      body: "Sábado, 31 de outubro, 14:30 · Salão principal. Saiu do calendário, com as escalas.",
    });
  });
});

describe("parseSystemChange", () => {
  it("reads the trigger's change column", () => {
    const parsed = parseSystemChange({
      title: "Ensaio do louvor",
      is_worship: false,
      fixed: false,
      starts_at: "2026-10-31T17:30:00+00:00",
      ends_at: "2026-10-31T19:00:00+00:00",
      location: "Salão principal",
      old_starts_at: "2026-10-31T17:30:00+00:00",
      old_ends_at: "2026-10-31T19:00:00+00:00",
      old_location: null,
      reason: "  ",
    });
    expect(parsed?.startsAt).toEqual(at("2026-10-31T14:30:00"));
    expect(parsed?.reason).toBeNull();
    expect(parsed?.oldLocation).toBeNull();
  });

  it("is null for a manual aviso", () => {
    expect(parseSystemChange(null)).toBeNull();
    expect(parseSystemChange({ title: 1 })).toBeNull();
  });
});

describe("systemAudience", () => {
  // Cancelled on Monday 26 Oct, 09:00.
  const change = (over: Partial<EventChange> = {}): EventChange => ({
    kind: "cancelled",
    startsAt: at("2026-10-31T14:30:00"),
    endsAt: at("2026-10-31T16:00:00"),
    oldStartsAt: at("2026-10-31T14:30:00"),
    oldEndsAt: at("2026-10-31T16:00:00"),
    visibility: "members",
    escalas: 3,
    guests: 0,
    published: false,
    hasItems: false,
    ...over,
  });

  it("within 7 days, no program: everyone who sees the event", () => {
    expect(systemAudience(change(), now)).toEqual({ audience: "members", targets: [] });
    expect(systemAudience(change({ visibility: "public" }), now)).toEqual({
      audience: "public",
      targets: [],
    });
  });

  it("the 7-day boundary: exactly 7 days ahead is the team only", () => {
    const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const end = new Date(sevenDays.getTime() + 60 * 60 * 1000);
    const exactly = { startsAt: sevenDays, oldStartsAt: sevenDays, endsAt: end, oldEndsAt: end };
    expect(systemAudience(change(exactly), now)).toEqual({ audience: "targeted", targets: ["team"] });
    const minuteBefore = new Date(sevenDays.getTime() - 60 * 1000);
    expect(
      systemAudience(change({ ...exactly, startsAt: minuteBefore, oldStartsAt: minuteBefore }), now),
    ).toEqual({ audience: "members", targets: [] });
  });

  it("a draft with a team tells the team; without a team, nobody", () => {
    const draft = { published: false, hasItems: true };
    expect(systemAudience(change(draft), now)).toEqual({ audience: "targeted", targets: ["team"] });
    expect(systemAudience(change({ ...draft, escalas: 0 }), now)).toBeNull();
    expect(systemAudience(change({ ...draft, escalas: 0, guests: 1 }), now)).toEqual({
      audience: "targeted",
      targets: ["team"],
    });
  });

  it("an untouched celebration far ahead (Aplicar às próximas) makes none", () => {
    const untouched = change({
      kind: "moved",
      startsAt: at("2026-12-05T09:30:00"),
      oldStartsAt: at("2026-12-05T09:30:00"),
      endsAt: at("2026-12-05T12:25:00"),
      oldEndsAt: at("2026-12-05T12:25:00"),
      visibility: "public",
      escalas: 0,
      hasItems: true,
    });
    expect(systemAudience(untouched, now)).toBeNull();
  });

  it("a published program within 7 days, no team: everyone", () => {
    expect(systemAudience(change({ published: true, hasItems: true, escalas: 0 }), now)).toEqual({
      audience: "members",
      targets: [],
    });
  });

  it("moved from soon to far still counts as soon", () => {
    const pushed = change({
      kind: "rescheduled",
      startsAt: at("2026-11-20T14:30:00"),
      endsAt: at("2026-11-20T16:00:00"),
      escalas: 0,
    });
    expect(systemAudience(pushed, now)).toEqual({ audience: "members", targets: [] });
  });

  it("private events stay Direcionado: the team, and a Ministério event's ministry", () => {
    expect(systemAudience(change({ visibility: "team" }), now)).toEqual({
      audience: "targeted",
      targets: ["team"],
    });
    expect(systemAudience(change({ visibility: "ministry" }), now)).toEqual({
      audience: "targeted",
      targets: ["team", "ministry"],
    });
  });

  it("nothing for an event that already ended", () => {
    const past = {
      startsAt: at("2026-10-25T08:00:00"),
      endsAt: at("2026-10-25T09:00:00"),
      oldStartsAt: at("2026-10-25T08:00:00"),
      oldEndsAt: at("2026-10-25T09:00:00"),
    };
    expect(systemAudience(change(past), now)).toBeNull();
  });

  it("deleted: each person with an escala, or nobody", () => {
    expect(systemAudience(change({ kind: "deleted" }), now)).toEqual({
      audience: "targeted",
      targets: ["people"],
    });
    expect(systemAudience(change({ kind: "deleted", escalas: 0, guests: 2 }), now)).toBeNull();
  });
});

describe("estimateReach", () => {
  const counts: ReachCounts = {
    members: 7,
    ministries: new Map([
      ["louvor", ["beatriz", "andrea", "victor"]],
      ["recepcao", ["juliana"]],
    ]),
    events: new Map([["cel-31", ["victor", "alexandre"]]]),
    withLogin: new Set(["beatriz", "andrea", "victor", "juliana", "alexandre", "nicolas", "debora"]),
  };

  it("Público and Membros", () => {
    expect(estimateReach("public", [], counts)).toBe(
      "Quem vai ver: qualquer pessoa, também sem login",
    );
    expect(estimateReach("members", [], counts)).toBe("Quem vai ver: cerca de 7 pessoas");
  });

  it("Louvor + the 31 Oct team counts Victor once", () => {
    expect(
      estimateReach(
        "targeted",
        [
          { kind: "ministry", id: "louvor" },
          { kind: "event", id: "cel-31" },
        ],
        counts,
      ),
    ).toBe("Quem vai ver: cerca de 4 pessoas");
  });

  it("a person without login reaches nobody; no target says so", () => {
    expect(estimateReach("targeted", [{ kind: "person", id: "kadu" }], counts)).toBe(
      "Quem vai ver: ninguém ainda. Escolha para quem é.",
    );
    expect(estimateReach("targeted", [{ kind: "person", id: "nicolas" }], counts)).toBe(
      "Quem vai ver: cerca de 1 pessoa",
    );
  });
});

describe("publishedAgo", () => {
  it("says hoje, ontem, há N dias, then the date", () => {
    expect(publishedAgo(at("2026-10-26T00:10:00"), now)).toBe("hoje");
    expect(publishedAgo(at("2026-10-25T23:50:00"), now)).toBe("ontem");
    expect(publishedAgo(at("2026-10-20T10:00:00"), now)).toBe("há 6 dias");
    expect(publishedAgo(at("2026-10-19T10:00:00"), now)).toBe("19 out");
    expect(publishedAgo(at("2025-10-19T10:00:00"), now)).toBe("19 out 2025");
  });
});

describe("announcementState", () => {
  it("is Oculto, Agendado, Expirado or Publicado", () => {
    expect(announcementState(aviso({ hiddenAt: now, publishAt: at("2026-10-30T10:00:00") }), now)).toBe(
      "hidden",
    );
    expect(announcementState(aviso({ publishAt: at("2026-10-30T10:00:00") }), now)).toBe("scheduled");
    expect(announcementState(aviso({ expiresAt: now }), now)).toBe("expired");
    expect(announcementState(aviso(), now)).toBe("published");
  });
});

describe("announcementProblem", () => {
  const ok = {
    title: "Ensaio geral",
    body: "",
    audience: "members" as const,
    targets: [],
    publishAt: now,
    expiresAt: null,
  };
  it("accepts a plain aviso", () => {
    expect(announcementProblem(ok)).toBeNull();
  });
  it("needs a title, a short body, targets for Direcionado, a valid time and a later expiry", () => {
    expect(announcementProblem({ ...ok, title: "  " })).toBe("title");
    expect(announcementProblem({ ...ok, title: "x".repeat(121) })).toBe("title");
    expect(announcementProblem({ ...ok, body: "x".repeat(2001) })).toBe("body");
    expect(announcementProblem({ ...ok, audience: "targeted" })).toBe("targets");
    expect(
      announcementProblem({ ...ok, audience: "targeted", targets: [{ kind: "person", id: "victor" }] }),
    ).toBeNull();
    expect(announcementProblem({ ...ok, publishAt: null })).toBe("publishAt");
    expect(announcementProblem({ ...ok, expiresAt: now })).toBe("expiry");
    expect(announcementProblem({ ...ok, expiresAt: at("2026-10-26T09:01:00") })).toBeNull();
  });
});
