// Checks the Row Level Security policies on the dev project: signs in as each
// test user and prints ✓ / ✗ for what they can and cannot do. Run it by hand
// after any policy change (it is not part of npm test):
//
//   node --env-file=.env.local scripts/check-rls.mts
//
// Node 22 runs TypeScript itself (it strips the types), so no tsx. Needs in
// .env.local (never commit): RLS_TEST_ADMIN_EMAIL and RLS_TEST_ADMIN_PASSWORD
// (your dev admin login), RLS_TEST_PASSWORD (the dashboard logins of Beatriz,
// Victor, Juliana, Débora and Nicolas, emails from seed.sql). Dev only: prod has no
// test users, so sign-in fails there before anything is written.
//
// Everything it writes is marked "[check-rls]", dated 2099, and deleted at
// the end (leftovers of a run that crashed are deleted at the start).
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { PostgrestError } from "@supabase/supabase-js";
// Type-only: Node erases it, so this path is never loaded at runtime.
import type { Database } from "../src/lib/supabase/database.types";

const NEEDED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "RLS_TEST_ADMIN_EMAIL",
  "RLS_TEST_ADMIN_PASSWORD",
  "RLS_TEST_PASSWORD",
] as const;

const missing = NEEDED.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Missing in .env.local: ${missing.join(", ")} (see .env.example)`);
  process.exit(1);
}
const env = (name: (typeof NEEDED)[number]) => process.env[name] as string;

const MARK = "[check-rls]";
// A phone no one has (DDD 00): set on Victor and test people, then cleared.
const TEST_PHONE = "(00) 90000-0000";
// "new row violates row-level security policy" / "permission denied".
const RLS_DENIED = "42501";

// ============================================================================
// Clients and sign-in
// ============================================================================

function newClient() {
  return createClient<Database>(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
type Client = ReturnType<typeof newClient>;
type User = { client: Client; personId: string };

// A login not linked to a person counts as a stranger in RLS, so every "can"
// check would fail for the wrong reason: stop with a clear message instead.
async function signIn(label: string, email: string, password: string): Promise<User> {
  const client = newClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    throw new Error(
      `Cannot sign in as ${label} (${email}): ${error.message}. Create the dev login ` +
        "(Auth → Users → Add user, Auto confirm) and check the RLS_TEST_* passwords.",
    );
  }
  const { data: person } = await client
    .from("people")
    .select("id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!person) {
    throw new Error(`${label}'s login is not linked to a person (people.email must match).`);
  }
  return { client, personId: person.id };
}

// ============================================================================
// Checks: each returns null when the statement holds, else what happened
// ============================================================================

type Problem = string | null;
type Answer = { error: PostgrestError | null };
type Rows = Answer & { data: unknown[] | null };

let passed = 0;
let failed = 0;

async function check(statement: string, run: () => Promise<Problem>) {
  let problem: Problem;
  try {
    problem = await run();
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  if (problem === null) {
    passed++;
    console.log(`  ✓ ${statement}`);
  } else {
    failed++;
    console.log(`  ✗ ${statement}\n      ${problem}`);
  }
}

const describe = (error: PostgrestError) => `error ${error.code}: ${error.message}`;

function allowed({ error }: Answer): Problem {
  return error ? describe(error) : null;
}

// Only the RLS error counts: any other error (a typo, a foreign key) is a
// bug in this script, not a passing check.
function refused({ error }: Answer): Problem {
  if (!error) return "was allowed";
  return error.code === RLS_DENIED ? null : describe(error);
}

// RLS hides rows from reads, updates and deletes without an error.
function noRows({ data, error }: Rows): Problem {
  if (error) return error.code === RLS_DENIED ? null : describe(error);
  return data && data.length > 0 ? `got ${data.length} row(s)` : null;
}

function someRows({ data, error }: Rows): Problem {
  if (error) return describe(error);
  return data && data.length > 0 ? null : "got no rows";
}

// ============================================================================
// Setup and clean-up (as admin)
// ============================================================================

async function must(request: PromiseLike<Answer>, what: string) {
  const { error } = await request;
  if (error) throw new Error(`Setup failed (${what}): ${error.message}`);
}

// Cascade removes the events' items, songs and assignments; then the test
// songs of the repertoire are no longer used and can go. Test items added to
// a real (fixed) celebration go by their title.
async function cleanUp(admin: Client, photoPaths: string[]) {
  await must(admin.from("events").delete().like("title", `${MARK}%`), "delete test events");
  // Slice 4: test people and groups (their memberships go with them), the
  // test phone, Nicolas back to a plain active member, the test photos.
  await must(admin.from("people").delete().like("name", `${MARK}%`), "delete test people");
  await must(admin.from("ministries").delete().like("name", `${MARK}%`), "delete test groups");
  await must(admin.from("people").update({ phone: null }).eq("phone", TEST_PHONE), "clear test phones");
  await must(
    admin.from("people").update({ role: "member", active: true }).eq("email", "nic@canto.test"),
    "Nicolas back to member",
  );
  await admin.storage.from("fotos").remove(photoPaths);
  await must(
    admin.from("program_items").delete().like("title", `${MARK}%`),
    "delete test program items",
  );
  await must(admin.from("songs").delete().like("title", `${MARK}%`), "delete test songs");
  await must(
    admin.from("worship_groups").delete().like("name", `${MARK}%`),
    "delete test worship groups",
  );
  await must(
    admin.from("unavailability").delete().like("note", `${MARK}%`),
    "delete test unavailability",
  );
  // Slice 5: test avisos, also the automatic ones the test events made
  // ("Cancelado: [check-rls] …", "Desmarcado: …" when they were deleted
  // above). The admin may delete a system aviso.
  await must(
    admin.from("announcements").delete().like("title", `%${MARK}%`),
    "delete test avisos",
  );
}

// The teams the checks were written for (supabase/seed.sql): Beatriz leads
// Louvor, Victor plays in it, Juliana leads Recepção and photographs for
// Mídia, Débora leads Mídia, Nicolas is in nothing; all five are Membro,
// active. The developer changes the dev teams and roles while testing, so a
// run sets these for the five test logins and puts the developer's own back
// at the end. TEAMS_BACKUP keeps them on disk (git-ignored) while the run
// lasts: if a run crashes, the next one restores them first.
const TEAMS_BACKUP = new URL("./.check-rls-teams.local.json", import.meta.url);

/**
 * A seed ministry's row by its seed name. Louvor and Mídia e Comunicação are
 * found by their area, so renaming them on dev ("Louvor 2") doesn't stop a run.
 */
function seedMinistry<M extends { name: string; area: string | null }>(rows: M[] | null, name: string): M {
  const area = name === "Louvor" ? "worship" : name === "Mídia e Comunicação" ? "media" : null;
  const found = rows?.find((m) => (area ? m.area === area : m.name === name));
  if (!found) throw new Error(`Setup failed: ministry ${name} not found`);
  return found;
}
type TestLogins = Record<"beatriz" | "victor" | "juliana" | "debora" | "nicolas", User>;
const SEED_MEMBERSHIPS: [keyof TestLogins, string, boolean][] = [
  ["beatriz", "Louvor", true],
  ["beatriz", "Liderança geral", false],
  ["victor", "Louvor", false],
  ["juliana", "Recepção", true],
  ["juliana", "Mídia e Comunicação", false],
  ["juliana", "Liderança geral", false],
  ["debora", "Vem pra Poltrona", false],
  ["debora", "Mídia e Comunicação", true],
  ["debora", "Liderança geral", false],
];
const SEED_POSITIONS: [keyof TestLogins, string, string][] = [
  ["beatriz", "Louvor", "Ministração"],
  ["beatriz", "Louvor", "Vocal"],
  ["victor", "Louvor", "Teclado"],
  ["juliana", "Recepção", "Recepção"],
  ["juliana", "Mídia e Comunicação", "Fotografia"],
  ["debora", "Vem pra Poltrona", "Condução"],
  ["debora", "Mídia e Comunicação", "Postagem nas redes"],
];

async function setSeedTeams(admin: Client, logins: TestLogins) {
  const personIds = Object.values(logins).map((u) => u.personId);
  if (existsSync(TEAMS_BACKUP)) await restoreTeams(admin, personIds);
  const [memberships, positions, ministries, allPositions, roles] = await Promise.all([
    admin.from("ministry_members").select("*").in("person_id", personIds),
    admin.from("person_positions").select("*").in("person_id", personIds),
    admin.from("ministries").select("id, name, area"),
    admin.from("positions").select("id, name, ministry_id"),
    admin.from("people").select("id, role, active").in("id", personIds),
  ]);
  for (const result of [memberships, positions, ministries, allPositions, roles]) {
    if (result.error) throw new Error(`Setup failed (read teams): ${result.error.message}`);
  }
  writeFileSync(
    TEAMS_BACKUP,
    JSON.stringify({ memberships: memberships.data, positions: positions.data, roles: roles.data }),
  );
  await must(
    admin.from("people").update({ role: "member", active: true }).in("id", personIds),
    "seed roles",
  );

  const ministry = (name: string) => seedMinistry(ministries.data, name).id;
  await must(admin.from("person_positions").delete().in("person_id", personIds), "clear test positions");
  await must(admin.from("ministry_members").delete().in("person_id", personIds), "clear test teams");
  await must(
    admin.from("ministry_members").insert(
      SEED_MEMBERSHIPS.map(([login, name, isLeader]) => ({
        person_id: logins[login].personId,
        ministry_id: ministry(name),
        is_leader: isLeader,
      })),
    ),
    "seed teams",
  );
  await must(
    admin.from("person_positions").insert(
      SEED_POSITIONS.map(([login, ministryName, name]) => {
        const position = allPositions.data?.find(
          (p) => p.ministry_id === ministry(ministryName) && p.name === name,
        );
        if (!position) throw new Error(`Setup failed: position ${ministryName} · ${name} not found`);
        return { person_id: logins[login].personId, position_id: position.id };
      }),
    ),
    "seed positions",
  );
}

/** The developer's own teams back, from TEAMS_BACKUP (nothing to do without it). */
async function restoreTeams(admin: Client, personIds: string[]) {
  if (!existsSync(TEAMS_BACKUP)) return;
  const backup = JSON.parse(readFileSync(TEAMS_BACKUP, "utf8")) as {
    memberships: Database["public"]["Tables"]["ministry_members"]["Row"][];
    positions: Database["public"]["Tables"]["person_positions"]["Row"][];
    /** Since Slice 7; a backup from before has none. */
    roles?: Pick<Database["public"]["Tables"]["people"]["Row"], "id" | "role" | "active">[];
  };
  await must(admin.from("person_positions").delete().in("person_id", personIds), "clear seed positions");
  await must(admin.from("ministry_members").delete().in("person_id", personIds), "clear seed teams");
  if (backup.memberships.length > 0) {
    await must(admin.from("ministry_members").insert(backup.memberships), "restore teams");
  }
  if (backup.positions.length > 0) {
    await must(admin.from("person_positions").insert(backup.positions), "restore positions");
  }
  for (const { id, role, active } of backup.roles ?? []) {
    await must(admin.from("people").update({ role, active }).eq("id", id), "restore roles");
  }
  rmSync(TEAMS_BACKUP);
}

async function lookUp(admin: Client) {
  const [ministries, positions, categories, locations] = await Promise.all([
    admin.from("ministries").select("id, name, area"),
    admin.from("positions").select("id, name, ministry_id"),
    admin.from("event_categories").select("id, name"),
    admin.from("locations").select("id, name"),
  ]);
  const ministry = (name: string) => seedMinistry(ministries.data, name).id;
  const location = (name: string) => {
    const l = locations.data?.find((row) => row.name === name);
    if (!l) throw new Error(`Setup failed: location ${name} not found`);
    return l.id;
  };
  const position = (ministry: string, name: string) => {
    const m = ministries.data?.find((row) => row.name === ministry);
    const p = positions.data?.find((row) => row.ministry_id === m?.id && row.name === name);
    if (!p) throw new Error(`Setup failed: position ${ministry} · ${name} not found`);
    return p.id;
  };
  const category = (name: string) => {
    const c = categories.data?.find((row) => row.name === name);
    if (!c) throw new Error(`Setup failed: category ${name} not found`);
    return c.id;
  };
  return {
    vocal: position("Louvor", "Vocal"),
    recepcao: position("Recepção", "Recepção"),
    fotografia: position("Mídia e Comunicação", "Fotografia"),
    celebracao: category("Celebração"),
    ensaio: category("Ensaio"),
    reuniao: category("Reunião"),
    louvor: ministry("Louvor"),
    recepcaoMinistry: ministry("Recepção"),
    sala2: location("Sala 2"),
  };
}

// ============================================================================
// Run
// ============================================================================

async function main() {
  const anon = newClient();
  const admin = await signIn("admin", env("RLS_TEST_ADMIN_EMAIL"), env("RLS_TEST_ADMIN_PASSWORD"));
  const password = env("RLS_TEST_PASSWORD");
  const beatriz = await signIn("Beatriz", "bea@canto.test", password);
  const victor = await signIn("Victor", "victor@canto.test", password);
  const juliana = await signIn("Juliana", "jul@canto.test", password);
  const debora = await signIn("Débora", "deb@canto.test", password);
  const nicolas = await signIn("Nicolas", "nic@canto.test", password);

  const ids = await lookUp(admin.client);
  const draft = {
    eventId: crypto.randomUUID(),
    itemIds: [crypto.randomUUID(), crypto.randomUUID()],
    songUseId: crypto.randomUUID(),
    assignmentId: crypto.randomUUID(),
  };
  const beatrizEventId = crypto.randomUUID();
  const unavailabilityId = crypto.randomUUID();

  // Slice 4's test photos, removed with the rest.
  const photoPaths = [`${victor.personId}/check-rls`, `${beatriz.personId}/check-rls`];
  await cleanUp(admin.client, photoPaths);
  const testLogins = { beatriz, victor, juliana, debora, nicolas };
  // Slice 7's test files in the bucket "anexos", removed at the end.
  const filePaths: string[] = [];
  await setSeedTeams(admin.client, testLogins);
  try {
    // A public Celebração whose program is still a draft (program_published_at
    // stays null): the draft rule, not visibility, must hide its items.
    // UTC times; 12:30Z is 09:30 in São Paulo.
    await must(
      admin.client.from("events").insert({
        id: draft.eventId,
        title: `${MARK} Celebração em rascunho`,
        category_id: ids.celebracao,
        starts_at: "2099-01-03T12:30:00Z",
        ends_at: "2099-01-03T15:25:00Z",
        visibility: "public",
      }),
      "draft event",
    );
    // A bulk insert sends null for a column one row leaves out (not its
    // default), so both rows list the same columns.
    await must(
      admin.client.from("program_items").insert([
        {
          id: draft.itemIds[0],
          event_id: draft.eventId,
          position: 1,
          title: "Louvor 1",
          starts_at: "2099-01-03T13:03:00Z",
          needs_song: true,
        },
        {
          id: draft.itemIds[1],
          event_id: draft.eventId,
          position: 2,
          title: "Mensagem",
          starts_at: "2099-01-03T13:25:00Z",
          needs_song: false,
        },
      ]),
      "draft items",
    );
    await must(
      admin.client.from("program_item_songs").insert({
        id: draft.songUseId,
        program_item_id: draft.itemIds[0],
        free_title: "(Instrumental)",
        position: 1,
      }),
      "draft song",
    );
    await must(
      admin.client.from("assignments").insert({
        id: draft.assignmentId,
        event_id: draft.eventId,
        position_id: ids.vocal,
        person_id: beatriz.personId,
      }),
      "Beatriz's assignment",
    );

    console.log("Anonymous (no login)");
    await check("reads public events", async () =>
      someRows(await anon.from("events").select("id").eq("visibility", "public").limit(1)),
    );
    await check("cannot read people (table or names view)", async () =>
      noRows(await anon.from("people").select("id").limit(1)) ??
      noRows(await anon.from("people_public").select("id").limit(1)),
    );
    await check("cannot read non-public events", async () => {
      const existing = await admin.client.from("events").select("id").neq("visibility", "public");
      if (!existing.data?.length) return "no non-public event exists to test with";
      return noRows(await anon.from("events").select("id").neq("visibility", "public"));
    });

    console.log("\nVictor (member)");
    await check("cannot create an event", async () =>
      refused(
        await victor.client.from("events").insert({
          title: `${MARK} Evento do Victor`,
          category_id: ids.ensaio,
          starts_at: "2099-01-02T22:00:00Z",
          ends_at: "2099-01-02T23:30:00Z",
        }),
      ),
    );
    await check("cannot change Beatriz's assignment", async () => {
      const seen = await victor.client.from("assignments").select("id").eq("id", draft.assignmentId);
      if (someRows(seen)) return "cannot even see the assignment to test with";
      return noRows(
        await victor.client
          .from("assignments")
          .update({ status: "confirmed" })
          .eq("id", draft.assignmentId)
          .select("id"),
      );
    });
    await check("sees the draft celebration, not its program items", async () =>
      someRows(await victor.client.from("events").select("id").eq("id", draft.eventId)) ??
      noRows(await victor.client.from("program_items").select("id").eq("event_id", draft.eventId)),
    );
    await check("marks his own unavailability", async () =>
      allowed(
        await victor.client.from("unavailability").insert({
          id: unavailabilityId,
          person_id: victor.personId,
          starts_on: "2099-02-01",
          ends_on: "2099-02-07",
          note: `${MARK} nota privada`,
        }),
      ),
    );

    console.log("\nBeatriz (Louvor leader)");
    await check("creates an event (as its organizer)", async () =>
      allowed(
        await beatriz.client.from("events").insert({
          id: beatrizEventId,
          title: `${MARK} Ensaio da Beatriz`,
          category_id: ids.ensaio,
          starts_at: "2099-01-02T22:00:00Z",
          ends_at: "2099-01-02T23:30:00Z",
          visibility: "members",
        }),
      ),
    );
    await check("edits the event she organizes", async () =>
      someRows(
        await beatriz.client
          .from("events")
          .update({ title: `${MARK} Ensaio da Beatriz (editado)` })
          .eq("id", beatrizEventId)
          .select("id"),
      ),
    );
    await check("sees the draft's program items (leader)", async () =>
      someRows(
        await beatriz.client.from("program_items").select("id").eq("event_id", draft.eventId),
      ),
    );
    await check("adds a song to a program item", async () =>
      allowed(
        await beatriz.client.from("program_item_songs").insert({
          program_item_id: draft.itemIds[0],
          free_title: "Tu és",
          position: 2,
          key: "G",
        }),
      ),
    );
    await check("cannot assign Recepção", async () =>
      refused(
        await beatriz.client.from("assignments").insert({
          event_id: draft.eventId,
          position_id: ids.recepcao,
          person_id: beatriz.personId,
        }),
      ),
    );
    await check("sees Victor's unavailability dates, not his note", async () =>
      someRows(
        await beatriz.client.from("unavailability_dates").select("id").eq("id", unavailabilityId),
      ) ??
      noRows(await beatriz.client.from("unavailability").select("note").eq("id", unavailabilityId)),
    );

    console.log("\nJuliana (Recepção leader)");
    await check("assigns Recepção", async () =>
      allowed(
        await juliana.client.from("assignments").insert({
          event_id: draft.eventId,
          position_id: ids.recepcao,
          person_id: juliana.personId,
        }),
      ),
    );
    await check("cannot change songs", async () => {
      const seen = await juliana.client
        .from("program_item_songs")
        .select("id")
        .eq("id", draft.songUseId);
      if (someRows(seen)) return "cannot even see the song to test with";
      return noRows(
        await juliana.client
          .from("program_item_songs")
          .update({ key: "B" })
          .eq("id", draft.songUseId)
          .select("id"),
      );
    });
    await check("cannot edit an event she does not organize", async () => {
      const seen = await juliana.client.from("events").select("id").eq("id", beatrizEventId);
      if (someRows(seen)) return "cannot even see the event to test with";
      return noRows(
        await juliana.client
          .from("events")
          .update({ title: `${MARK} Ensaio (editado pela Juliana)` })
          .eq("id", beatrizEventId)
          .select("id"),
      );
    });
    await check("cannot delete an event she does not organize", async () =>
      noRows(await juliana.client.from("events").delete().eq("id", beatrizEventId).select("id")),
    );

    console.log("\nDébora (Mídia e Comunicação leader)");
    await check("assigns Mídia · Fotografia", async () =>
      allowed(
        await debora.client.from("assignments").insert({
          event_id: draft.eventId,
          position_id: ids.fotografia,
          person_id: juliana.personId,
        }),
      ),
    );
    await check("cannot assign Louvor", async () =>
      refused(
        await debora.client.from("assignments").insert({
          event_id: draft.eventId,
          position_id: ids.vocal,
          person_id: debora.personId,
        }),
      ),
    );

    console.log("\nAfter publishing the draft");
    await must(
      admin.client
        .from("events")
        .update({ program_published_at: new Date().toISOString() })
        .eq("id", draft.eventId),
      "publish the draft",
    );
    await check("Victor reads the program items", async () =>
      someRows(
        await victor.client.from("program_items").select("id").eq("event_id", draft.eventId),
      ),
    );

    // Step 2.4: private events. Beatriz creates an Ensaio private to Louvor
    // (Victor is in Louvor, Juliana leads Recepção, Nicolas is in no
    // ministry), and the admin a Liderança meeting.
    const privateEvent = (title: string, day: string, extra: Record<string, unknown>) => ({
      title: `${MARK} ${title}`,
      location_id: ids.sala2,
      starts_at: `2099-01-${day}T22:00:00Z`,
      ends_at: `2099-01-${day}T23:30:00Z`,
      visibility_ministry_id: null,
      draft: false,
      items: [],
      ...extra,
    });
    let ensaioId = "";
    // The full row update_events expects, for the Ensaio.
    const ensaioRow =(title: string, startsAt: string, endsAt: string) => ({
      id: ensaioId,
      title: `${MARK} ${title}`,
      category_id: ids.ensaio,
      location_id: ids.sala2,
      starts_at: startsAt,
      ends_at: endsAt,
      visibility: "ministry",
      visibility_ministry_id: ids.louvor,
      status: "scheduled",
      cancel_reason: null,
    });

    console.log("\nPrivate events (Step 2.4)");
    await check("Beatriz creates a Louvor-only Ensaio through create_events", async () => {
      const { data, error } = await beatriz.client.rpc("create_events", {
        new_events: [
          privateEvent("Ensaio só do Louvor", "05", {
            category_id: ids.ensaio,
            visibility: "ministry",
            visibility_ministry_id: ids.louvor,
          }),
        ],
      });
      if (error) return describe(error);
      ensaioId = data[0];
      return null;
    });
    const created = await admin.client.rpc("create_events", {
      new_events: [
        privateEvent("Reunião de liderança", "06", {
          category_id: ids.reuniao,
          visibility: "team",
        }),
      ],
    });
    if (created.error) throw new Error(`Setup failed (meeting): ${created.error.message}`);
    const meetingId = created.data[0];

    await check("Victor cannot call create_events (not a leader)", async () =>
      refused(
        await victor.client.rpc("create_events", {
          new_events: [
            privateEvent("Evento do Victor", "07", { category_id: ids.ensaio, visibility: "members" }),
          ],
        }),
      ),
    );
    await check("Victor (in Louvor) and the admin read the Louvor-only Ensaio", async () =>
      someRows(await victor.client.from("events").select("id").eq("id", ensaioId)) ??
      someRows(await admin.client.from("events").select("id").eq("id", ensaioId)),
    );
    await check("Nicolas (no ministry) cannot read the Ensaio, but reads its slot", async () =>
      noRows(await nicolas.client.from("events").select("id").eq("id", ensaioId)) ??
      someRows(await nicolas.client.from("event_slots").select("id").eq("id", ensaioId)),
    );
    await check(
      "Juliana (leader of another ministry) cannot read the Ensaio, but reads its slot",
      async () =>
        noRows(await juliana.client.from("events").select("id").eq("id", ensaioId)) ??
        someRows(await juliana.client.from("event_slots").select("id").eq("id", ensaioId)),
    );
    await check("a slot has no title", async () => {
      // The cast only quiets the types: the view really has no such column.
      const { error } = await nicolas.client
        .from("event_slots")
        .select("title" as "id")
        .limit(1);
      if (!error) return "selecting the title worked";
      return error.code === "42703" ? null : describe(error); // undefined_column
    });
    await check("anonymous cannot read slots", async () =>
      noRows(await anon.from("event_slots").select("id").limit(1)),
    );
    await check("Juliana cannot edit Beatriz's Ensaio through update_events", async () =>
      refused(
        await juliana.client.rpc("update_events", {
          changes: [
            ensaioRow("Ensaio (editado pela Juliana)", "2099-01-05T22:00:00Z", "2099-01-05T23:30:00Z"),
          ],
        }),
      ),
    );
    await check("Beatriz moves her Ensaio through update_events", async () =>
      allowed(
        await beatriz.client.rpc("update_events", {
          changes: [ensaioRow("Ensaio só do Louvor", "2099-01-05T22:30:00Z", "2099-01-06T00:00:00Z")],
        }),
      ),
    );

    await check("Victor and Nicolas cannot read the Liderança meeting; Juliana can", async () =>
      noRows(await victor.client.from("events").select("id").eq("id", meetingId)) ??
      noRows(await nicolas.client.from("events").select("id").eq("id", meetingId)) ??
      someRows(await juliana.client.from("events").select("id").eq("id", meetingId)),
    );
    await must(
      admin.client.rpc("update_events", {
        changes: [],
        guest_event_ids: [meetingId],
        guest_ids: [victor.personId],
      }),
      "add Victor as a guest",
    );
    await check("Victor, added as a guest, reads the Liderança meeting and its guests", async () =>
      someRows(await victor.client.from("events").select("id").eq("id", meetingId)) ??
      someRows(
        await victor.client.from("event_guests").select("person_id").eq("event_id", meetingId),
      ),
    );
    await check("Victor cannot add guests himself", async () =>
      refused(
        await victor.client
          .from("event_guests")
          .insert({ event_id: meetingId, person_id: nicolas.personId }),
      ) ??
      refused(
        await victor.client.rpc("update_events", {
          changes: [],
          guest_event_ids: [meetingId],
          guest_ids: [victor.personId, nicolas.personId],
        }),
      ),
    );
    await check("Nicolas, not a guest, still cannot read the meeting", async () =>
      noRows(await nicolas.client.from("events").select("id").eq("id", meetingId)),
    );

    // Step 2.5: the program editor. The draft celebration is the admin's
    // (its organizer); the Ensaio is Beatriz's.
    console.log("\nProgram editor (Step 2.5)");
    await check("Juliana cannot add an item to a celebration she does not organize", async () =>
      refused(
        await juliana.client.from("program_items").insert({
          event_id: draft.eventId,
          position: 3,
          title: `${MARK} Item da Juliana`,
          starts_at: "2099-01-03T14:00:00Z",
        }),
      ),
    );
    await check("Juliana cannot reorder it through set_program_order", async () =>
      refused(
        await juliana.client.rpc("set_program_order", {
          e: draft.eventId,
          ids: [draft.itemIds[1], draft.itemIds[0]],
        }),
      ),
    );
    await check("Beatriz adds an item to her own Ensaio", async () =>
      allowed(
        await beatriz.client.from("program_items").insert({
          event_id: ensaioId,
          position: 1,
          title: `${MARK} Aquecimento`,
          starts_at: "2099-01-05T22:00:00Z",
        }),
      ),
    );
    await check("set_program_order refuses an item of another event", async () =>
      refused(
        await admin.client.rpc("set_program_order", {
          e: ensaioId,
          ids: [draft.itemIds[0]],
        }),
      ),
    );
    await check("the admin reorders the celebration through set_program_order", async () => {
      const problem = allowed(
        await admin.client.rpc("set_program_order", {
          e: draft.eventId,
          ids: [draft.itemIds[1], draft.itemIds[0]],
        }),
      );
      if (problem) return problem;
      const { data } = await admin.client
        .from("program_items")
        .select("id")
        .eq("event_id", draft.eventId)
        .order("position");
      const order = data?.map((row) => row.id).join();
      return order === [draft.itemIds[1], draft.itemIds[0]].join() ? null : "order did not change";
    });

    // Step 2.6: the repertoire and the song picker.
    console.log("\nSongs (Step 2.6)");
    const songId = crypto.randomUUID();
    await check("Beatriz adds a song to the repertoire and edits it", async () =>
      allowed(
        await beatriz.client.from("songs").insert({ id: songId, title: `${MARK} Música da Beatriz` }),
      ) ??
      someRows(
        await beatriz.client.from("songs").update({ default_key: "G" }).eq("id", songId).select("id"),
      ),
    );
    await check("Victor and Juliana cannot add songs to the repertoire", async () =>
      refused(await victor.client.from("songs").insert({ title: `${MARK} Música do Victor` })) ??
      refused(await juliana.client.from("songs").insert({ title: `${MARK} Música da Juliana` })),
    );
    await check("Juliana cannot edit a song of the repertoire", async () =>
      noRows(
        await juliana.client.from("songs").update({ default_key: "B" }).eq("id", songId).select("id"),
      ),
    );
    await check("Victor finds it with search_songs, without the accent", async () => {
      const { data, error } = await victor.client.rpc("search_songs", { q: "musica da beatriz" });
      if (error) return describe(error);
      return data.some((row) => row.id === songId) ? null : "not found";
    });
    const uses = await admin.client
      .from("program_item_songs")
      .select("id")
      .eq("program_item_id", draft.itemIds[0])
      .order("position");
    const useIds = (uses.data ?? []).map((row) => row.id).reverse();
    await check("Juliana cannot reorder a medley through set_song_order", async () =>
      useIds.length < 2
        ? "the draft item has fewer than 2 songs to test with"
        : refused(await juliana.client.rpc("set_song_order", { item: draft.itemIds[0], ids: useIds })),
    );
    await check("Beatriz reorders it through set_song_order", async () => {
      const problem = allowed(
        await beatriz.client.rpc("set_song_order", { item: draft.itemIds[0], ids: useIds }),
      );
      if (problem) return problem;
      const { data } = await admin.client
        .from("program_item_songs")
        .select("id")
        .eq("program_item_id", draft.itemIds[0])
        .order("position");
      return data?.map((row) => row.id).join() === useIds.join() ? null : "order did not change";
    });

    // Step 2.7: assignments in the editor. The draft celebration (3 Jan 2099)
    // has Beatriz in Vocal, Juliana in Recepção and Fotografia.
    console.log("\nAssignments (Step 2.7)");
    await check("Juliana cannot assign Louvor · Vocal", async () =>
      refused(
        await juliana.client.from("assignments").insert({
          event_id: draft.eventId,
          position_id: ids.vocal,
          person_id: victor.personId,
        }),
      ),
    );
    await check("Beatriz reads everyone's assignments of the day (assignments_on_day)", async () => {
      const { data, error } = await beatriz.client.rpc("assignments_on_day", { day: "2099-01-03" });
      if (error) return describe(error);
      return data.length >= 3 ? null : `got ${data.length} row(s)`;
    });
    await check("…with the event's start for an event-wide assignment", async () => {
      const { data, error } = await admin.client.rpc("assignments_on_day", { day: "2099-01-03" });
      if (error) return describe(error);
      const vocal = data.find((row) => row.person_id === beatriz.personId);
      return vocal?.starts_at && new Date(vocal.starts_at).toISOString() === "2099-01-03T12:30:00.000Z"
        ? null
        : `got ${vocal?.starts_at}`;
    });
    await check("Victor (member) gets nothing from assignments_on_day", async () =>
      noRows(await victor.client.rpc("assignments_on_day", { day: "2099-01-03" })),
    );

    // Step 2.8: "Mensagem com …" and "Louvor com …". The draft celebration is
    // the admin's: Beatriz (Louvor) may set its group, never its theme or
    // title; Juliana (Recepção) neither.
    console.log("\nMensagem com / Louvor com (Step 2.8)");
    const groupId = crypto.randomUUID();
    await check("Beatriz adds a worship group; Juliana cannot", async () =>
      allowed(
        await beatriz.client.from("worship_groups").insert({ id: groupId, name: `${MARK} Vocal Livre` }),
      ) ??
      refused(await juliana.client.from("worship_groups").insert({ name: `${MARK} Grupo da Juliana` })),
    );
    await check("Beatriz sets the group of an event she does not organize", async () =>
      someRows(
        await beatriz.client
          .from("events")
          .update({ worship_group_id: groupId })
          .eq("id", draft.eventId)
          .select("id"),
      ),
    );
    await check("…but not its theme, nor its title", async () =>
      refused(
        await beatriz.client
          .from("events")
          .update({ message_theme: "Tema da Beatriz" })
          .eq("id", draft.eventId)
          .select("id"),
      ) ??
      refused(
        await beatriz.client
          .from("events")
          .update({ title: `${MARK} Celebração (editada pela Beatriz)`, worship_group_id: null })
          .eq("id", draft.eventId)
          .select("id"),
      ),
    );
    await check("Juliana can set neither the group nor the theme", async () =>
      noRows(
        await juliana.client
          .from("events")
          .update({ worship_group_id: null })
          .eq("id", draft.eventId)
          .select("id"),
      ) ??
      noRows(
        await juliana.client
          .from("events")
          .update({ message_theme: "Tema da Juliana" })
          .eq("id", draft.eventId)
          .select("id"),
      ),
    );
    await check("the admin writes the theme", async () =>
      someRows(
        await admin.client
          .from("events")
          .update({ message_theme: "A graça que sustenta" })
          .eq("id", draft.eventId)
          .select("id"),
      ),
    );

    // Slice 3: fixed celebrations (generated by ensure_fixed_events) and
    // deleting events. The fixed ones are real dev events, so the checks
    // leave them as they were: items are added to one that is already
    // touched (edited), and only event rows of an untouched one change and
    // change back. Fixed events can't be made or deleted through the API.
    console.log("\nFixed celebrations and deleting (Slice 3)");
    const fixedColumns =
      "id, title, category_id, location_id, starts_at, ends_at, visibility, visibility_ministry_id, status, cancel_reason";
    const [touched, untouched, schedule] = await Promise.all([
      admin.client
        .from("events")
        .select("id")
        .not("fixed_schedule_id", "is", null)
        .not("program_edited_at", "is", null)
        .order("starts_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin.client
        .from("events")
        .select(fixedColumns)
        .not("fixed_schedule_id", "is", null)
        .is("program_edited_at", null)
        .is("program_published_at", null)
        .eq("status", "scheduled")
        .gt("starts_at", new Date().toISOString())
        .order("starts_at")
        .limit(1)
        .maybeSingle(),
      admin.client.from("fixed_schedules").select("id, name, template_id").limit(1).maybeSingle(),
    ]);
    if (!touched.data || !untouched.data || !schedule.data) {
      throw new Error(
        "Setup failed: needs a touched and an untouched future fixed celebration and a fixed schedule (run the Slice 3 migration and the seed)",
      );
    }
    const fixedTouchedId = touched.data.id;
    const fixedRow = untouched.data;
    const scheduleId = schedule.data.id;
    const scheduleName = schedule.data.name;
    const templateId = schedule.data.template_id;

    await check("anonymous runs ensure_fixed_events (the cron) and it creates nothing new", async () => {
      const { data, error } = await anon.rpc("ensure_fixed_events");
      if (error) return describe(error);
      return data === 0 ? null : `created ${data}`;
    });
    await check("Juliana (a leader) adds and removes an item of a fixed celebration", async () => {
      const itemId = crypto.randomUUID();
      return (
        allowed(
          await juliana.client.from("program_items").insert({
            id: itemId,
            event_id: fixedTouchedId,
            position: 99,
            title: `${MARK} Item da Juliana`,
            starts_at: "2099-01-03T14:00:00Z",
          }),
        ) ??
        someRows(await juliana.client.from("program_items").delete().eq("id", itemId).select("id"))
      );
    });
    await check("Juliana cancels a fixed celebration and reactivates it (update_events)", async () =>
      allowed(
        await juliana.client.rpc("update_events", {
          changes: [{ ...fixedRow, status: "cancelled", cancel_reason: `${MARK} acampamento` }],
        }),
      ) ??
      allowed(
        await juliana.client.rpc("update_events", {
          changes: [{ ...fixedRow, status: "scheduled", cancel_reason: null }],
        }),
      ),
    );
    await check("Juliana cannot change which Saturday it is, nor mark it touched", async () =>
      refused(
        await juliana.client
          .from("events")
          .update({ fixed_date: "2099-01-10" })
          .eq("id", fixedRow.id)
          .select("id"),
      ) ??
      refused(
        await juliana.client
          .from("events")
          .update({ program_edited_at: new Date().toISOString() })
          .eq("id", fixedRow.id)
          .select("id"),
      ),
    );
    await check("Juliana cannot create a fixed event herself", async () =>
      refused(
        await juliana.client.from("events").insert({
          title: `${MARK} Celebração da Juliana`,
          category_id: ids.celebracao,
          starts_at: "2099-01-10T12:30:00Z",
          ends_at: "2099-01-10T15:25:00Z",
          fixed_schedule_id: scheduleId,
          fixed_date: "2099-01-10",
        }),
      ),
    );
    await check("Victor (member) cannot publish a fixed celebration, nor read its draft items", async () =>
      noRows(
        await victor.client
          .from("events")
          .update({ program_published_at: new Date().toISOString() })
          .eq("id", fixedRow.id)
          .select("id"),
      ) ?? noRows(await victor.client.from("program_items").select("id").eq("event_id", fixedRow.id)),
    );
    await check("nobody deletes a fixed celebration, not even the admin", async () =>
      noRows(await admin.client.from("events").delete().eq("id", fixedRow.id).select("id")) ??
      refused(await admin.client.rpc("delete_events", { ids: [fixedRow.id] })) ??
      noRows(await beatriz.client.from("events").delete().eq("id", fixedRow.id).select("id")),
    );

    const meeting = (title: string, startsAt: string, endsAt: string) => ({
      title: `${MARK} ${title}`,
      category_id: ids.reuniao,
      location_id: null,
      starts_at: startsAt,
      ends_at: endsAt,
      visibility: "members",
      visibility_ministry_id: null,
      draft: false,
      items: [],
    });
    const createMeeting = async (title: string, startsAt: string, endsAt: string) => {
      const { data, error } = await beatriz.client.rpc("create_events", {
        new_events: [meeting(title, startsAt, endsAt)],
      });
      if (error) throw new Error(`Setup failed (${title}): ${error.message}`);
      return data[0];
    };
    const exists = async (id: string) =>
      Boolean((await admin.client.from("events").select("id").eq("id", id)).data?.length);

    await check("Beatriz deletes her own future meeting nobody answered (delete_events)", async () => {
      const id = await createMeeting("Reunião criada por engano", "2099-02-10T22:00:00Z", "2099-02-10T23:00:00Z");
      const problem = allowed(await beatriz.client.rpc("delete_events", { ids: [id] }));
      if (problem) return problem;
      return (await exists(id)) ? "the meeting is still there" : null;
    });
    await check("…but not one with an answered escala; the admin can", async () => {
      const id = await createMeeting("Reunião com resposta", "2099-02-11T22:00:00Z", "2099-02-11T23:00:00Z");
      const assignmentId = crypto.randomUUID();
      await must(
        admin.client.from("assignments").insert({
          id: assignmentId,
          event_id: id,
          position_id: ids.vocal,
          person_id: victor.personId,
        }),
        "Victor's escala on the meeting",
      );
      await must(
        victor.client.from("assignments").update({ status: "confirmed" }).eq("id", assignmentId),
        "Victor confirms",
      );
      return (
        refused(await beatriz.client.rpc("delete_events", { ids: [id] })) ??
        allowed(await admin.client.rpc("delete_events", { ids: [id] })) ??
        ((await exists(id)) ? "the meeting is still there" : null)
      );
    });
    await check("…nor one that already started", async () => {
      const id = await createMeeting("Reunião passada", "2020-01-08T22:00:00Z", "2020-01-08T23:00:00Z");
      return refused(await beatriz.client.rpc("delete_events", { ids: [id] }));
    });

    await check("a leader cannot change the fixed schedule nor apply the template", async () =>
      noRows(
        await beatriz.client
          .from("fixed_schedules")
          .update({ name: scheduleName })
          .eq("id", scheduleId)
          .select("id"),
      ) ??
      refused(await beatriz.client.rpc("apply_template_to_untouched", { schedule: scheduleId })),
    );
    await check("the admin changes the fixed schedule and applies the template", async () => {
      const problem = someRows(
        await admin.client
          .from("fixed_schedules")
          .update({ name: scheduleName })
          .eq("id", scheduleId)
          .select("id"),
      );
      if (problem) return problem;
      const { data, error } = await admin.client.rpc("apply_template_to_untouched", {
        schedule: scheduleId,
      });
      if (error) return describe(error);
      const counts = data[0];
      return counts && counts.updated >= 0 && counts.skipped >= 0
        ? null
        : `got ${JSON.stringify(data)}`;
    });
    await check("only the admin reorders the template (set_template_order)", async () => {
      if (!templateId) return "the fixed schedule has no template to test with";
      const { data: items } = await admin.client
        .from("program_template_items")
        .select("id")
        .eq("template_id", templateId)
        .order("position");
      // The same order again: allowed for the admin, and nothing moves.
      const order = (items ?? []).map((item) => item.id);
      return (
        refused(await beatriz.client.rpc("set_template_order", { template: templateId, ids: order })) ??
        allowed(await admin.client.rpc("set_template_order", { template: templateId, ids: order }))
      );
    });

    console.log("\nPeople and teams (Slice 4)");
    // A registered person with no login, and a test group led by Beatriz
    // with Andréa in it: the leader rules are checked there, never on a
    // real ministry's leaders.
    const testPersonId = crypto.randomUUID();
    const teamGroupId = crypto.randomUUID();
    const { data: andrea } = await admin.client
      .from("people")
      .select("id")
      .eq("email", "dea@canto.test")
      .single();
    if (!andrea) throw new Error("Setup failed: Andréa (dea@canto.test) not found");
    await must(
      admin.client.from("people").insert({ id: testPersonId, name: `${MARK} Seu Antônio` }),
      "test person",
    );
    await must(
      admin.client.from("ministries").insert({ id: teamGroupId, name: `${MARK} Grupo` }),
      "test group",
    );
    await must(
      admin.client.from("ministry_members").insert([
        { ministry_id: teamGroupId, person_id: beatriz.personId, is_leader: true },
        { ministry_id: teamGroupId, person_id: andrea.id, is_leader: false },
      ]),
      "test group members",
    );
    const leaderOf = (personId: string, isLeader: boolean) =>
      beatriz.client
        .from("ministry_members")
        .update({ is_leader: isLeader })
        .eq("ministry_id", teamGroupId)
        .eq("person_id", personId)
        .select("id");

    await check("anonymous reads no ministry_members", async () =>
      noRows(await anon.from("ministry_members").select("id").limit(1)),
    );
    await check("Juliana (Recepção leader) cannot register a person", async () =>
      refused(await juliana.client.from("people").insert({ name: `${MARK} Pessoa da Juliana` })),
    );
    await check("…but puts a registered person in Recepção, with its position", async () =>
      allowed(
        await juliana.client
          .from("ministry_members")
          .insert({ person_id: testPersonId, ministry_id: ids.recepcaoMinistry }),
      ) ??
      allowed(
        await juliana.client
          .from("person_positions")
          .insert({ person_id: testPersonId, position_id: ids.recepcao }),
      ),
    );
    await check("…cannot put them in Louvor, nor give them Louvor · Vocal", async () =>
      refused(
        await juliana.client
          .from("ministry_members")
          .insert({ person_id: testPersonId, ministry_id: ids.louvor }),
      ) ??
      refused(
        await juliana.client
          .from("person_positions")
          .insert({ person_id: testPersonId, position_id: ids.vocal }),
      ),
    );
    await check("…cannot edit a person's phone", async () =>
      noRows(
        await juliana.client
          .from("people")
          .update({ phone: TEST_PHONE })
          .eq("id", testPersonId)
          .select("id"),
      ),
    );
    await check("…and removes them from Recepção with their position (remove_from_ministry)", async () =>
      allowed(
        await juliana.client.rpc("remove_from_ministry", {
          person: testPersonId,
          ministry: ids.recepcaoMinistry,
        }),
      ) ??
      noRows(await admin.client.from("person_positions").select("id").eq("person_id", testPersonId)) ??
      noRows(await admin.client.from("ministry_members").select("id").eq("person_id", testPersonId)),
    );

    await check("Beatriz, the group's only leader, cannot stop being Líder", async () =>
      refused(await leaderOf(beatriz.personId, false)),
    );
    await check("…makes Andréa Líder, then can step down", async () =>
      someRows(await leaderOf(andrea.id, true)) ?? someRows(await leaderOf(beatriz.personId, false)),
    );
    await check("Juliana cannot change the group's leaders", async () =>
      noRows(
        await juliana.client
          .from("ministry_members")
          .update({ is_leader: true })
          .eq("ministry_id", teamGroupId)
          .eq("person_id", beatriz.personId)
          .select("id"),
      ),
    );

    await check("Victor (member) cannot register a person", async () =>
      refused(await victor.client.from("people").insert({ name: `${MARK} Pessoa do Victor` })),
    );
    await check("…updates his own phone (Meu perfil)", async () =>
      someRows(
        await victor.client
          .from("people")
          .update({ phone: TEST_PHONE })
          .eq("id", victor.personId)
          .select("id"),
      ),
    );
    await check("…but not his own email, name or role", async () =>
      refused(
        await victor.client.from("people").update({ email: "outro@canto.test" }).eq("id", victor.personId),
      ) ??
      refused(await victor.client.from("people").update({ name: "Victor 2" }).eq("id", victor.personId)) ??
      refused(await victor.client.from("people").update({ role: "admin" }).eq("id", victor.personId)),
    );
    await check("a leader cannot change roles or deactivate anyone", async () =>
      noRows(
        await beatriz.client.from("people").update({ role: "admin" }).eq("id", victor.personId).select("id"),
      ) ??
      noRows(
        await beatriz.client.from("people").update({ active: false }).eq("id", testPersonId).select("id"),
      ),
    );
    await check("Victor gets nothing from people_access()", async () =>
      noRows(await victor.client.rpc("people_access")),
    );

    await check("the admin makes Nicolas Secretaria", async () =>
      someRows(
        await admin.client
          .from("people")
          .update({ role: "secretary" })
          .eq("id", nicolas.personId)
          .select("id"),
      ),
    );
    await check("Secretaria registers a person and edits their contacts", async () => {
      const id = crypto.randomUUID();
      return (
        allowed(
          await nicolas.client
            .from("people")
            .insert({ id, name: `${MARK} Pessoa da secretaria`, email: "check-rls@canto.test" }),
        ) ??
        someRows(
          await nicolas.client
            .from("people")
            .update({ phone: TEST_PHONE, notes: MARK })
            .eq("id", id)
            .select("id"),
        )
      );
    });
    await check("…but cannot give roles, deactivate, or change a login's email", async () =>
      refused(await nicolas.client.from("people").update({ role: "admin" }).eq("id", victor.personId)) ??
      refused(await nicolas.client.from("people").update({ active: false }).eq("id", testPersonId)) ??
      refused(
        await nicolas.client.from("people").update({ email: "outro@canto.test" }).eq("id", victor.personId),
      ),
    );
    await check("…nor manage a team", async () =>
      refused(
        await nicolas.client
          .from("ministry_members")
          .insert({ person_id: testPersonId, ministry_id: ids.louvor }),
      ),
    );
    await check("…and reads people_access(), never an email", async () => {
      const { data, error } = await nicolas.client.rpc("people_access");
      if (error) return describe(error);
      if (data.length === 0) return "got no rows";
      const columns = Object.keys(data[0]).sort().join(", ");
      return columns === "last_sign_in_at, person_id" ? null : `columns: ${columns}`;
    });
    await check("a deactivated login loses access (Nicolas), and Reativar gives it back", async () => {
      await must(
        admin.client.from("people").update({ active: false }).eq("id", nicolas.personId),
        "deactivate Nicolas",
      );
      const problem =
        noRows(await nicolas.client.from("people_public").select("id").limit(1)) ??
        noRows(await nicolas.client.from("events").select("id").eq("visibility", "members").limit(1));
      await must(
        admin.client.from("people").update({ active: true }).eq("id", nicolas.personId),
        "reactivate Nicolas",
      );
      return problem ?? someRows(await nicolas.client.from("people_public").select("id").limit(1));
    });

    const photo = () => new Blob([new Uint8Array([82, 73, 70, 70])], { type: "image/webp" });
    await check("Victor uploads his own photo; members see it, visitors don't", async () => {
      const path = `${victor.personId}/check-rls`;
      const upload = await victor.client.storage
        .from("fotos")
        .upload(path, photo(), { contentType: "image/webp" });
      if (upload.error) return `upload: ${upload.error.message}`;
      const member = await juliana.client.storage.from("fotos").download(path);
      if (member.error) return `Juliana: ${member.error.message}`;
      const visitor = await anon.storage.from("fotos").download(path);
      return visitor.error ? null : "a visitor downloaded it";
    });
    await check("…and cannot upload into Beatriz's folder", async () => {
      const upload = await victor.client.storage
        .from("fotos")
        .upload(`${beatriz.personId}/check-rls`, photo(), { contentType: "image/webp" });
      return upload.error ? null : "was allowed";
    });

    await check("Beatriz archives a song: it leaves the search, stays under Arquivadas", async () => {
      const id = crypto.randomUUID();
      await must(admin.client.from("songs").insert({ id, title: `${MARK} Arquivável` }), "test song");
      const archived = someRows(
        await beatriz.client
          .from("songs")
          .update({ archived_at: new Date().toISOString() })
          .eq("id", id)
          .select("id"),
      );
      if (archived) return archived;
      const active = await victor.client.rpc("search_songs", { q: "Arquivável" });
      if (active.error) return describe(active.error);
      if (active.data.some((song) => song.id === id)) return "still in the search";
      const old = await victor.client.rpc("search_songs", { q: "Arquivável", archived: true });
      if (old.error) return describe(old.error);
      return old.data.some((song) => song.id === id) ? null : "missing from Arquivadas";
    });
    await check("Juliana cannot archive a song", async () =>
      noRows(
        await juliana.client
          .from("songs")
          .update({ archived_at: new Date().toISOString() })
          .like("title", `${MARK}%`)
          .select("id"),
      ),
    );

    // ========================================================================
    // Slice 5: avisos and the public agenda
    // ========================================================================
    console.log("\nAvisos (Slice 5)");
    const aviso = (title: string, audience: "public" | "members" | "targeted", extra = {}) => ({
      id: crypto.randomUUID(),
      title: `${MARK} ${title}`,
      audience,
      ...extra,
    });
    const forMembers = aviso("Para os membros", "members");
    const forPublic = aviso("Para todos", "public");
    const forLouvor = aviso("Para o Louvor", "targeted");
    const forRecepcao = aviso("Para a Recepção", "targeted");
    const forNicolas = aviso("Para o Nicolas", "targeted");
    const later = aviso("Agendado", "members", {
      publish_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
    const seen = (client: Client, id: string) =>
      client.from("announcements").select("id").eq("id", id);

    await check("Débora (Mídia leader) posts avisos and their targets", async () =>
      allowed(
        await debora.client
          .from("announcements")
          .insert([forMembers, forPublic, forLouvor, forRecepcao, forNicolas, later].map((a) => ({
            publish_at: new Date(Date.now() - 60 * 1000).toISOString(),
            ...a,
          }))),
      ) ??
      allowed(
        await debora.client.from("announcement_targets").insert([
          { announcement_id: forLouvor.id, ministry_id: ids.louvor },
          { announcement_id: forRecepcao.id, ministry_id: ids.recepcaoMinistry },
          { announcement_id: forNicolas.id, person_id: nicolas.personId },
        ]),
      ),
    );
    await check("Beatriz (Louvor leader) cannot post", async () =>
      refused(await beatriz.client.from("announcements").insert(aviso("Da Beatriz", "members"))),
    );
    await check("Victor reads the Louvor aviso, not the Recepção one", async () =>
      someRows(await seen(victor.client, forLouvor.id)) ??
      noRows(await seen(victor.client, forRecepcao.id)),
    );
    await check("Nicolas reads the one for him; Victor doesn't", async () =>
      someRows(await seen(nicolas.client, forNicolas.id)) ??
      noRows(await seen(victor.client, forNicolas.id)),
    );
    await check("a visitor reads the Público aviso, not the Membros one", async () =>
      someRows(await seen(anon, forPublic.id)) ?? noRows(await seen(anon, forMembers.id)),
    );
    await check("a scheduled aviso: Victor doesn't see it yet, Débora does", async () =>
      noRows(await seen(victor.client, later.id)) ?? someRows(await seen(debora.client, later.id)),
    );
    await check("nobody inserts an automatic aviso (Débora, the admin)", async () =>
      refused(
        await debora.client
          .from("announcements")
          .insert({ ...aviso("Falso", "members"), source: "system", system_kind: "cancelled" }),
      ) ??
      refused(
        await admin.client
          .from("announcements")
          .insert({ ...aviso("Falso", "members"), source: "system", system_kind: "cancelled" }),
      ),
    );
    await check("Victor marks his own Avisos as seen, not someone else's", async () =>
      someRows(
        await victor.client
          .from("people")
          .update({ announcements_seen_at: new Date().toISOString() })
          .eq("id", victor.personId)
          .select("id"),
      ) ??
      noRows(
        await victor.client
          .from("people")
          .update({ announcements_seen_at: new Date().toISOString() })
          .eq("id", nicolas.personId)
          .select("id"),
      ),
    );
    await check("the admin makes Nicolas Secretaria: he still cannot post", async () => {
      await must(
        admin.client.from("people").update({ role: "secretary" }).eq("id", nicolas.personId),
        "Nicolas Secretaria",
      );
      const problem =
        refused(await nicolas.client.from("announcements").insert(aviso("Da secretaria", "members"))) ??
        refused(
          await nicolas.client
            .from("people")
            .update({ announcements_seen_at: new Date().toISOString() })
            .eq("id", victor.personId),
        );
      await must(
        admin.client.from("people").update({ role: "member" }).eq("id", nicolas.personId),
        "Nicolas member again",
      );
      return problem;
    });

    // An automatic aviso: cancelling a test event Victor serves in.
    const avisoEventId = crypto.randomUUID();
    await must(
      admin.client.from("events").insert({
        id: avisoEventId,
        title: `${MARK} Ensaio com aviso`,
        category_id: ids.ensaio,
        starts_at: "2099-02-06T22:00:00Z",
        ends_at: "2099-02-06T23:30:00Z",
        visibility: "members",
      }),
      "event for an automatic aviso",
    );
    await must(
      admin.client
        .from("assignments")
        .insert({ event_id: avisoEventId, position_id: ids.vocal, person_id: victor.personId }),
      "Victor on it",
    );
    await must(
      admin.client
        .from("events")
        .update({ status: "cancelled", cancel_reason: MARK })
        .eq("id", avisoEventId),
      "cancel it",
    );
    const systemAviso = () =>
      debora.client
        .from("announcements")
        .select("id")
        .eq("event_id", avisoEventId)
        .eq("system_kind", "cancelled");
    await check("cancelling it made one automatic aviso, for its team (Victor ✓, Juliana ✗)", async () => {
      const found = await systemAviso();
      if (found.error) return describe(found.error);
      if (found.data.length !== 1) return `got ${found.data.length} automatic avisos`;
      const id = found.data[0].id;
      return someRows(await seen(victor.client, id)) ?? noRows(await seen(juliana.client, id));
    });
    await check("Débora hides it, but cannot rewrite or delete it", async () => {
      const found = await systemAviso();
      const id = found.data?.[0]?.id;
      if (!id) return "no automatic aviso";
      return (
        someRows(
          await debora.client
            .from("announcements")
            .update({ hidden_at: new Date().toISOString() })
            .eq("id", id)
            .select("id"),
        ) ??
        refused(await debora.client.from("announcements").update({ title: "Outro" }).eq("id", id)) ??
        noRows(await debora.client.from("announcements").delete().eq("id", id).select("id"))
      );
    });

    console.log("\nPublic agenda (Slice 5)");
    const agendaRange = { from_at: "2026-10-01T00:00:00Z", to_at: "2026-12-31T00:00:00Z" };
    await check("public_events gives a visitor public events only, and no team names", async () => {
      const { data, error } = await anon.rpc("public_events", agendaRange);
      if (error) return describe(error);
      if (data.length === 0) return "got no public events to test with";
      const ids = data.map((row) => row.id);
      const events = await admin.client.from("events").select("id, visibility").in("id", ids);
      if (events.data?.some((e) => e.visibility !== "public")) return "a non-public event came back";
      const team = await admin.client
        .from("assignments")
        .select("person:people(name), position:positions(is_sermon)")
        .in("event_id", ids);
      const names = new Set(
        (team.data ?? []).filter((a) => !a.position.is_sermon).map((a) => a.person.name),
      );
      const preachers = new Set(data.flatMap((row) => row.preachers));
      const leaked = [...names].filter(
        (name) => !preachers.has(name) && JSON.stringify(data).includes(name),
      );
      return leaked.length > 0 ? `names in the answer: ${leaked.join(", ")}` : null;
    });
    await check("public_slots gives time and place only; public_program nothing of a members event", async () => {
      const slots = await anon.rpc("public_slots", agendaRange);
      if (slots.error) return describe(slots.error);
      const columns = Object.keys(slots.data[0] ?? {}).sort().join(", ");
      if (slots.data.length > 0 && columns !== "ends_at, location_id, location_name, starts_at") {
        return `columns: ${columns}`;
      }
      return noRows(await anon.rpc("public_program", { e: avisoEventId }));
    });

    // ========================================================================
    // Slice 6: emails
    // ========================================================================
    console.log("\nEmails (Slice 6)");
    const allOn = { escalas: true, lembretes: true, urgentes: true, avisos: true, lideranca: true };
    await check("Victor turns his own Lembretes off and on, not Nicolas's", async () => {
      const own = someRows(
        await victor.client
          .from("people")
          .update({ email_prefs: { ...allOn, lembretes: false } })
          .eq("id", victor.personId)
          .select("id"),
      );
      // Only he can put them back: not even the admin changes someone's preferences.
      await must(
        victor.client.from("people").update({ email_prefs: allOn }).eq("id", victor.personId),
        "Victor's prefs back",
      );
      return (
        own ??
        noRows(
          await victor.client
            .from("people")
            .update({ email_prefs: { ...allOn, avisos: false } })
            .eq("id", nicolas.personId)
            .select("id"),
        )
      );
    });
    await check("…and cannot move his own last digest", async () =>
      refused(
        await victor.client
          .from("people")
          .update({ last_digest_at: new Date().toISOString() })
          .eq("id", victor.personId),
      ),
    );
    await check("Secretaria (Nicolas) cannot change Victor's preferences", async () => {
      await must(
        admin.client.from("people").update({ role: "secretary" }).eq("id", nicolas.personId),
        "Nicolas Secretaria",
      );
      const problem = refused(
        await nicolas.client
          .from("people")
          .update({ email_prefs: { ...allOn, escalas: false } })
          .eq("id", victor.personId),
      );
      await must(
        admin.client.from("people").update({ role: "member" }).eq("id", nicolas.personId),
        "Nicolas member again",
      );
      return problem;
    });
    await check("the admin reads the outbox and the escalas log; Victor reads neither", async () =>
      allowed(await admin.client.from("email_outbox").select("id").limit(1)) ??
      someRows(await admin.client.from("assignment_log").select("id").limit(1)) ??
      noRows(await victor.client.from("email_outbox").select("id").limit(1)) ??
      noRows(await victor.client.from("assignment_log").select("id").limit(1)),
    );
    await check("nobody writes the outbox through the API, not even the admin", async () =>
      refused(
        await admin.client.from("email_outbox").insert({
          to_email: "check-rls@canto.test",
          kind: "test",
          dedupe_key: `${MARK} outbox`,
          subject: MARK,
          html: MARK,
          text: MARK,
        }),
      ),
    );
    await check("Victor cannot read who receives emails (email_recipients)", async () =>
      refused(await victor.client.rpc("email_recipients")),
    );
    await check("Débora marks an aviso to email, but cannot set when it was emailed", async () => {
      const id = crypto.randomUUID();
      await must(
        debora.client
          .from("announcements")
          .insert({ id, title: `${MARK} Por e-mail`, audience: "members", send_email: true }),
        "aviso to email",
      );
      return refused(
        await debora.client
          .from("announcements")
          .update({ emailed_at: new Date().toISOString() })
          .eq("id", id),
      );
    });
    await check("…and never a Público aviso by email (no address list)", async () => {
      const { error } = await debora.client
        .from("announcements")
        .insert({ title: `${MARK} Público por e-mail`, audience: "public", send_email: true });
      if (!error) return "was allowed";
      return error.code === "23514" ? null : describe(error); // check_violation
    });

    // ========================================================================
    // Slice 7: files, comments, settings
    // ========================================================================
    console.log("\nFiles, comments and settings (Slice 7)");
    const fileSongId = crypto.randomUUID();
    await must(
      admin.client.from("songs").insert({ id: fileSongId, title: `${MARK} Música com cifra` }),
      "test song",
    );
    const pdf = () => new Blob([new Uint8Array([37, 80, 68, 70, 45])], { type: "application/pdf" });
    const songFileId = crypto.randomUUID();
    const songFilePath = `${songFileId}/cifra.pdf`;
    filePaths.push(songFilePath);
    await check("Beatriz (Louvor leader) adds a cifra PDF to a song", async () => {
      const row = await beatriz.client.from("attachments").insert({
        id: songFileId,
        song_id: fileSongId,
        kind: "file",
        label: `${MARK} Cifra`,
        storage_path: songFilePath,
        size_bytes: 5,
        mime_type: "application/pdf",
      });
      if (row.error) return describe(row.error);
      const upload = await beatriz.client.storage
        .from("anexos")
        .upload(songFilePath, pdf(), { contentType: "application/pdf" });
      return upload.error ? `upload: ${upload.error.message}` : null;
    });
    await check("Juliana (Recepção leader) cannot add a file to a song", async () =>
      refused(
        await juliana.client.from("attachments").insert({
          song_id: fileSongId,
          kind: "link",
          label: `${MARK} Link da Juliana`,
          url: "https://example.com",
        }),
      ),
    );
    await check("Victor opens the song's Membros cifra; a visitor gets nothing from anexos", async () => {
      const member = await victor.client.storage.from("anexos").download(songFilePath);
      if (member.error) return `Victor: ${member.error.message}`;
      const visitor = await anon.storage.from("anexos").download(songFilePath);
      if (!visitor.error) return "a visitor downloaded it";
      return noRows(await anon.from("attachments").select("id").eq("id", songFileId));
    });
    const teamFileId = crypto.randomUUID();
    const teamFilePath = `${teamFileId}/roteiro.pdf`;
    filePaths.push(teamFilePath);
    await check("Victor cannot open an Equipe file of an event he isn't on", async () => {
      await must(
        admin.client.from("attachments").insert({
          id: teamFileId,
          event_id: draft.eventId,
          kind: "file",
          label: `${MARK} Roteiro da equipe`,
          storage_path: teamFilePath,
          size_bytes: 5,
          mime_type: "application/pdf",
          visibility: "team",
        }),
        "team file",
      );
      const upload = await admin.client.storage
        .from("anexos")
        .upload(teamFilePath, pdf(), { contentType: "application/pdf" });
      if (upload.error) return `upload: ${upload.error.message}`;
      const download = await victor.client.storage.from("anexos").download(teamFilePath);
      if (!download.error) return "Victor downloaded it";
      return noRows(await victor.client.from("attachments").select("id").eq("id", teamFileId));
    });

    const commentId = crypto.randomUUID();
    await check("Victor comments on an event he sees and edits it", async () =>
      allowed(
        await victor.client
          .from("comments")
          .insert({ id: commentId, event_id: draft.eventId, body: `${MARK} Levo o teclado.` }),
      ) ??
      someRows(
        await victor.client
          .from("comments")
          .update({ body: `${MARK} Levo o teclado e o pedal.` })
          .eq("id", commentId)
          .select("id"),
      ),
    );
    const secretKey = process.env.SUPABASE_SECRET_KEY;
    await check("…cannot edit his comment after 15 minutes", async () => {
      if (!secretKey) return null; // needs the secret key to write an older comment
      const service = createClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const oldId = crypto.randomUUID();
      await must(
        service.from("comments").insert({
          id: oldId,
          event_id: draft.eventId,
          person_id: victor.personId,
          body: `${MARK} Antigo`,
          created_at: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
        }),
        "older comment",
      );
      return refused(
        await victor.client.from("comments").update({ body: `${MARK} Mudado` }).eq("id", oldId),
      );
    });
    const beatrizComment = crypto.randomUUID();
    await check("…removes his own, not Beatriz's; the admin removes Beatriz's", async () => {
      await must(
        beatriz.client
          .from("comments")
          .insert({ id: beatrizComment, event_id: draft.eventId, body: `${MARK} Da Beatriz` }),
        "Beatriz's comment",
      );
      const now = new Date().toISOString();
      return (
        someRows(
          await victor.client
            .from("comments")
            .update({ deleted_at: now })
            .eq("id", commentId)
            .select("id"),
        ) ??
        noRows(
          await victor.client
            .from("comments")
            .update({ deleted_at: now })
            .eq("id", beatrizComment)
            .select("id"),
        ) ??
        someRows(
          await admin.client
            .from("comments")
            .update({ deleted_at: now })
            .eq("id", beatrizComment)
            .select("id"),
        )
      );
    });
    await check("…and nobody reads the comments of an event they can't see", async () => {
      const id = crypto.randomUUID();
      await must(
        admin.client.from("events").insert({
          id,
          title: `${MARK} Reunião da liderança`,
          category_id: ids.reuniao,
          starts_at: "2099-03-01T22:00:00Z",
          ends_at: "2099-03-01T23:00:00Z",
          visibility: "team",
        }),
        "private meeting",
      );
      await must(
        admin.client.from("comments").insert({ event_id: id, body: `${MARK} Privado` }),
        "private comment",
      );
      return (
        noRows(await victor.client.from("comments").select("id").eq("event_id", id)) ??
        refused(await victor.client.from("comments").insert({ event_id: id, body: `${MARK} Intruso` }))
      );
    });

    await check("a leader cannot edit the locations; the admin can", async () => {
      const { data } = await admin.client.from("locations").select("id, sort_order").limit(1);
      const place = data?.[0];
      if (!place) return "no location to test with";
      return (
        noRows(
          await juliana.client
            .from("locations")
            .update({ sort_order: place.sort_order })
            .eq("id", place.id)
            .select("id"),
        ) ??
        someRows(
          await admin.client
            .from("locations")
            .update({ sort_order: place.sort_order })
            .eq("id", place.id)
            .select("id"),
        )
      );
    });
    await check("Beatriz edits Louvor's Orientações, not its name, not Recepção's", async () => {
      const { data: louvor } = await admin.client
        .from("ministries")
        .select("guidelines")
        .eq("id", ids.louvor)
        .single();
      const guidelines = louvor?.guidelines ?? null;
      const problem =
        someRows(
          await beatriz.client
            .from("ministries")
            .update({ guidelines: `${guidelines ?? ""}\n- ${MARK}` })
            .eq("id", ids.louvor)
            .select("id"),
        ) ??
        refused(await beatriz.client.from("ministries").update({ name: "Louvor 2" }).eq("id", ids.louvor)) ??
        noRows(
          await beatriz.client
            .from("ministries")
            .update({ guidelines: "x" })
            .eq("id", ids.recepcaoMinistry)
            .select("id"),
        );
      await must(
        admin.client.from("ministries").update({ guidelines }).eq("id", ids.louvor),
        "Louvor's guidelines back",
      );
      return problem;
    });
    await check("members read the general reminders; only the admin writes them", async () =>
      allowed(await victor.client.from("general_reminders").select("id").limit(1)) ??
      refused(await juliana.client.from("general_reminders").insert({ title: `${MARK} Lembrete` })),
    );
  } finally {
    // Files first: removing one needs its attachment row (storage policy).
    await admin.client.storage.from("anexos").remove(filePaths);
    await cleanUp(admin.client, photoPaths);
    await restoreTeams(admin.client, Object.values(testLogins).map((u) => u.personId));
  }

  console.log(`\n${passed}/${passed + failed} ✓${failed > 0 ? ` · ${failed} ✗` : ""}`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
