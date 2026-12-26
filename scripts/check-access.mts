// Second part of the policy checks (check-rls.mts is the first): the two
// levels of administration, "Quem pode o quê", proposals, use of spaces,
// notes, the Canto Diário, meetings and what a visitor can reach.
//
//   node --env-file=.env.local scripts/check-access.mts
//
// Same needs and rules as check-rls.mts: never on production. Besides those
// logins it signs in as the director (Alexandre) with RLS_TEST_PASSWORD.
// Everything it writes is marked "[check-access]" and deleted at the end.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const adminEmail = process.env.RLS_TEST_ADMIN_EMAIL ?? "";
const adminPassword = process.env.RLS_TEST_ADMIN_PASSWORD ?? "";
const password = process.env.RLS_TEST_PASSWORD ?? "";
if (!url || !key || !adminEmail || !adminPassword || !password) {
  console.error("Missing variables in .env.local (see the top of check-rls.mts)");
  process.exit(1);
}

const MARK = "[check-access]";
const newClient = () =>
  createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
type Client = ReturnType<typeof newClient>;
type Who = { db: Client; id: string };

async function signIn(email: string, secret: string): Promise<Who> {
  const db = newClient();
  const { data, error } = await db.auth.signInWithPassword({ email, password: secret });
  if (error) throw new Error(`Cannot sign in as ${email}: ${error.message}`);
  const { data: person } = await db.from("people").select("id").eq("user_id", data.user.id).single();
  if (!person) throw new Error(`${email} is not linked to a person`);
  return { db, id: person.id };
}

let passed = 0;
let failed = 0;
type Answer = { error: { code?: string; message: string } | null; data?: unknown };

/** `yes`: it worked and touched something. `no`: refused, or RLS hid every row. */
async function check(statement: string, expected: "yes" | "no", run: () => PromiseLike<Answer>) {
  const { data, error } = await run();
  const did = !error && !(Array.isArray(data) && data.length === 0) && data !== null;
  const ok = expected === "yes" ? did : !did;
  if (ok) passed++;
  else failed++;
  const why = error ? `${error.code}: ${error.message}` : JSON.stringify(data)?.slice(0, 120);
  console.log(`  ${ok ? "✓" : "✗"} ${statement}${ok ? "" : `\n      ${why}`}`);
}

const visitor = newClient();
const [admin, director, juliana, debora, victor] = await Promise.all([
  signIn(adminEmail, adminPassword),
  signIn("alexandre@canto.test", password),
  signIn("jul@canto.test", password), // leads Recepção
  signIn("deb@canto.test", password), // leads Mídia e Comunicação
  signIn("victor@canto.test", password), // a member
]);

const { data: category } = await admin.db
  .from("event_categories")
  .select("id")
  .eq("name", "Reunião")
  .single();
const { data: place } = await admin.db.from("locations").select("id").limit(1).single();
if (!category || !place) throw new Error("Setup: the seed's lists are missing");

async function cleanUp() {
  await admin.db.from("access_grants").delete().eq("person_id", victor.id);
  await admin.db.from("events").delete().like("title", `${MARK}%`);
  await admin.db.from("calendar_notes").delete().like("body", `${MARK}%`);
  await admin.db.from("space_bookings").delete().like("reason", `${MARK}%`);
  // The automatic avisos these changes wrote ("Espaço liberado: …").
  await admin.db.from("announcements").delete().like("title", `%${MARK}%`);
  await admin.db.from("texts").delete().like("title", `${MARK}%`);
  await admin.db.from("reader_messages").delete().like("body", `${MARK}%`);
}

try {
  await cleanUp();

  console.log("\nTwo levels of administration");
  await check("the director reads every person", "yes", () => director.db.from("people").select("id, phone"));
  await check("the director doesn't change anyone's role", "no", () =>
    director.db.from("people").update({ role: "secretary" }).eq("id", victor.id).select("id"));
  await check("the director doesn't give access", "no", () =>
    director.db
      .from("access_grants")
      .insert({ person_id: victor.id, area: "agenda", level: "edit" })
      .select("person_id"));
  await check("the director doesn't create an espaço", "no", () =>
    director.db.from("locations").insert({ name: `${MARK} sala` }).select("id"));
  await check("the director changes the public page's texts", "yes", async () => {
    const { data } = await director.db.from("site_texts").select("key, body").limit(1).single();
    if (!data) throw new Error("Setup: no site_texts");
    return director.db.from("site_texts").update({ body: data.body }).eq("key", data.key).select("key");
  });
  await check("a leader doesn't change the public page's texts", "no", async () => {
    const { data } = await juliana.db.from("site_texts").select("key, body").limit(1).single();
    if (!data) throw new Error("Setup: no site_texts");
    return juliana.db.from("site_texts").update({ body: data.body }).eq("key", data.key).select("key");
  });

  console.log("\nProposals of the year's agenda");
  const proposal = {
    title: `${MARK} proposta`,
    category_id: category.id,
    starts_at: "2099-05-02T18:00:00Z",
    ends_at: "2099-05-02T20:00:00Z",
    visibility: "members" as const,
    proposed_at: new Date().toISOString(),
  };
  const { data: event, error } = await juliana.db
    .from("events")
    .insert({ ...proposal, organizer_id: juliana.id, created_by: juliana.id })
    .select("id")
    .single();
  if (error) throw new Error(`Setup: ${error.message}`);
  await check("another leader sees a proposal", "yes", () =>
    debora.db.from("events").select("id").eq("id", event.id));
  await check("a member doesn't", "no", () =>
    victor.db.from("events").select("id").eq("id", event.id));
  await check("nobody is escalado on it", "no", async () => {
    const { data: position } = await admin.db.from("positions").select("id").limit(1).single();
    return admin.db
      .from("assignments")
      .insert({ event_id: event.id, position_id: position?.id ?? "", person_id: victor.id })
      .select("id");
  });
  await check("a member doesn't publish it", "no", () =>
    victor.db.rpc("publish_proposals", { ids: [event.id] }));
  await juliana.db.rpc("publish_proposals", { ids: [event.id] });
  await check("published, the member sees it", "yes", () =>
    victor.db.from("events").select("id").eq("id", event.id));

  console.log("\nSpaces and notes");
  const use = {
    booking_kind: "use" as const,
    why: `${MARK} limpeza`,
    from_at: "2099-06-06T12:00:00Z",
    to_at: "2099-06-06T14:00:00Z",
    places: [place.id],
  };
  await check("a leader marks the use of a space", "yes", () => juliana.db.rpc("book_space", use));
  await check("a member doesn't, before being given it", "no", () => victor.db.rpc("book_space", use));
  await admin.db.from("access_grants").insert({ person_id: victor.id, area: "agenda", level: "edit" });
  await check("a member given Agenda does", "yes", () => victor.db.rpc("book_space", use));
  await check("everyone sees when a space is in use", "yes", () =>
    victor.db.from("space_bookings").select("id").like("reason", `${MARK}%`));
  await admin.db.from("access_grants").delete().eq("person_id", victor.id);
  await juliana.db
    .from("calendar_notes")
    .insert({ body: `${MARK} nota`, starts_on: "2099-06-06", ends_on: "2099-06-06", created_by: juliana.id });
  await check("leaders read the agenda's notes", "yes", () =>
    debora.db.from("calendar_notes").select("id").like("body", `${MARK}%`));
  await check("members don't", "no", () =>
    victor.db.from("calendar_notes").select("id").like("body", `${MARK}%`));

  console.log("\nThe live program");
  const { data: liveEvent, error: liveError } = await juliana.db
    .from("events")
    .insert({ ...proposal, title: `${MARK} ao vivo`, proposed_at: null, organizer_id: juliana.id, created_by: juliana.id })
    .select("id")
    .single();
  if (liveError) throw new Error(`Setup: ${liveError.message}`);
  const { data: liveItem, error: itemError } = await juliana.db
    .from("program_items")
    .insert({ event_id: liveEvent.id, position: 1, title: "Abertura", starts_at: proposal.starts_at })
    .select("id")
    .single();
  if (itemError) throw new Error(`Setup: ${itemError.message}`);
  const start = (who: Who) => async () => {
    const answer = await who.db.rpc("start_program_item", { item: liveItem.id });
    return { error: answer.error, data: "started" };
  };
  const undo = (who: Who) => async () => {
    const answer = await who.db.rpc("undo_program_start", { e: liveEvent.id });
    return { error: answer.error, data: "undone" };
  };
  const readStarts = (who: Who) => () =>
    who.db.from("program_item_starts").select("program_item_id").eq("program_item_id", liveItem.id);
  const adjust = (who: Who, minutes?: number) => async () => {
    const answer = await who.db.rpc("adjust_program_item", {
      item: liveItem.id,
      skip: false,
      new_minutes: minutes,
    });
    return { error: answer.error, data: "adjusted" };
  };
  const readAdjustments = (who: Who) => () =>
    who.db.from("program_item_adjustments").select("minutes").eq("program_item_id", liveItem.id);
  await check("a member doesn't adjust a length", "no", adjust(victor, 4));
  await check("who organizes the event does", "yes", adjust(juliana, 4));
  await check("leaders see it", "yes", readAdjustments(debora));
  await check("a member who doesn't serve that day doesn't", "no", readAdjustments(victor));
  await check("nobody writes an adjustment by hand", "no", () =>
    juliana.db.from("program_item_adjustments").delete().eq("program_item_id", liveItem.id).select("minutes"));
  await check("a leader of Mídia goes back to the plan", "yes", adjust(debora));
  await check("and the adjustment is gone", "no", readAdjustments(debora));
  await check("a member doesn't run the program", "no", start(victor));
  await check("who organizes the event does", "yes", start(juliana));
  await check("leaders follow it", "yes", readStarts(debora));
  await check("a member who doesn't serve that day doesn't", "no", readStarts(victor));
  await check("nobody writes a start by hand", "no", () =>
    juliana.db.from("program_item_starts").delete().eq("program_item_id", liveItem.id).select("program_item_id"));
  await check("a leader of Mídia goes back", "yes", undo(debora));
  await check("and the start is gone", "no", readStarts(debora));
  const { data: mediaPosition } = await admin.db
    .from("positions")
    .select("id, ministry:ministries!inner(area)")
    .eq("ministry.area", "media")
    .limit(1)
    .single();
  if (!mediaPosition) throw new Error("Setup: Mídia has no position");
  const { error: dutyError } = await admin.db
    .from("assignments")
    .insert({ event_id: liveEvent.id, person_id: victor.id, position_id: mediaPosition.id });
  if (dutyError) throw new Error(`Setup: ${dutyError.message}`);
  await check("who serves in Mídia that day runs it", "yes", start(victor));
  await check("and follows it", "yes", readStarts(victor));

  console.log("\nCanto Diário");
  const { data: text, error: textError } = await debora.db
    .from("texts")
    .insert({ title: `${MARK} texto`, slug: "check-access-texto", kind: "meditation", created_by: debora.id })
    .select("id")
    .single();
  if (textError) throw new Error(`Setup: ${textError.message}`);
  await check("a visitor doesn't read a draft", "no", () =>
    visitor.rpc("public_texts", { one_slug: "check-access-texto" }));
  await check("nor through the table", "no", () => visitor.from("texts").select("id"));
  await check("a leader of another area doesn't publish", "no", () =>
    juliana.db.from("texts").update({ status: "published" }).eq("id", text.id).select("id"));
  await check("a visitor writes to the team", "yes", async () => {
    const answer = await visitor.rpc("send_reader_message", {
      about: "",
      who: "Visitante",
      contact: "",
      message: `${MARK} olá`,
    });
    return { error: answer.error, data: "sent" };
  });
  await check("who publishes reads the message", "yes", () =>
    debora.db.from("reader_messages").select("id").like("body", `${MARK}%`));
  await check("a member doesn't", "no", () =>
    victor.db.from("reader_messages").select("id").like("body", `${MARK}%`));

  console.log("\nA visitor");
  for (const table of ["people", "unavailability", "assignments", "answer_links", "access_grants", "program_item_notes", "program_item_starts",
    "program_item_adjustments", "team_messages", "meeting_records", "readers"] as const) {
    await check(`reads nothing of ${table}`, "no", () => visitor.from(table).select("*").limit(1));
  }
  await check("reads a public event, but not the leadership's observations", "no", () =>
    visitor.from("events").select("id, notes, organizer_id").limit(1));
  await check("opens no answer link by guessing", "no", async () => {
    const answer = await visitor.rpc("answer_link_open", { t: "nao-existe" });
    return { error: answer.error, data: answer.data };
  });
  await check("an answer link's table is closed to members too", "no", () =>
    victor.db.from("answer_links").select("*").limit(1));
} catch (error) {
  failed++;
  console.error(error instanceof Error ? error.message : error);
} finally {
  await cleanUp();
}
console.log(`\n${passed}/${passed + failed} ✓`);
process.exit(failed === 0 ? 0 : 1);
