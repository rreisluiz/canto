import { Suspense } from "react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, Plus, Search } from "lucide-react";
import { z } from "zod";
import { Loading } from "@/components/Loading";
import { PersonAccessChip, RoleChip } from "@/components/PersonAccessChip";
import { PersonDetail } from "@/components/PersonDetail";
import { PersonForm } from "@/components/PersonForm";
import { PersonAvatar } from "@/components/PersonName";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { SegmentedLinks } from "@/components/SegmentedLinks";
import { TeamsView } from "@/components/TeamsView";
import { Button, buttonVariants } from "@/components/ui/button";
import { getAccess } from "@/lib/auth";
import type { Access } from "@/lib/domain/access";
import {
  ACCESS_FILTERS,
  accessCounts,
  filterPeople,
  maskPhone,
  type AccessFilter,
} from "@/lib/domain/people";
import { teamsLine } from "@/lib/domain/team";
import { loadPeople, type PeopleData } from "@/lib/queries/people";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.people.title} · ${t.app.name}` };

const { people: copy } = t;
const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const secondary = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk",
);

type Params = Record<string, string | string[] | undefined>;

/** The Acesso filter in the URL (`?acesso=sem-acesso`), in Portuguese like the page. */
const ACCESS_SLUGS: Record<AccessFilter, string> = {
  all: "todas",
  active: "com-acesso",
  invited: "convidadas",
  none: "sem-acesso",
  inactive: "desativadas",
};

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");
const uuid = (value: string | string[] | undefined) =>
  typeof value === "string" && z.uuid().safeParse(value).success ? value : null;

// Pessoas (Step 4.3, mockup "Gestão · Pessoas"): everyone the community
// works with. Leaders read (contacts too), Secretaria and admin register
// and edit, each ministry's leaders manage its team (Ministérios e grupos,
// `?aba=ministerios`). The title shows at once; the rest streams in behind
// this page's own Suspense.
export default function PeoplePage({ searchParams }: PageProps<"/gestao/pessoas">) {
  return (
    <>
      <h1 className="font-display text-[32px] leading-[38px] font-medium">{copy.title}</h1>
      <Suspense fallback={<Loading />}>
        <People searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function People({ searchParams }: Pick<PageProps<"/gestao/pessoas">, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.seesPeople) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;

  const data = await loadPeople();
  const teamsTab = params.aba === "ministerios";
  const active = data.people.filter((p) => p.active);

  return (
    <>
      <div className="-mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm leading-5 text-stone">
          {copy.summary(active.length, active.filter((p) => p.access === "active").length)} ·{" "}
          {copy.contactsNote}
        </p>
        {access.editsPeople && !teamsTab && (
          <Link href="/gestao/pessoas?novo=1" className={cn(buttonVariants(), "h-11 text-[15px]")}>
            <Plus aria-hidden />
            {copy.add}
          </Link>
        )}
      </div>
      <div className="max-w-md">
        <SegmentedLinks
          label={copy.tabsLabel}
          items={[
            { href: "/gestao/pessoas", label: copy.tabs.people, active: !teamsTab },
            {
              href: "/gestao/pessoas?aba=ministerios",
              label: copy.tabs.teams,
              active: teamsTab,
            },
          ]}
        />
      </div>
      {teamsTab ? (
        <TeamsView
          data={data}
          access={access}
          selectedId={uuid(params.ministerio)}
          meId={access.personId}
        />
      ) : (
        <PeopleTab data={data} access={access} params={params} />
      )}
    </>
  );
}

function PeopleTab({ data, access, params }: { data: PeopleData; access: Access; params: Params }) {
  const query = text(params.q).trim().slice(0, 80);
  const ministryId = data.teams.some((team) => team.id === params.ministerio)
    ? (params.ministerio as string)
    : null;
  const accessFilter =
    ACCESS_FILTERS.find((filter) => ACCESS_SLUGS[filter] === params.acesso) ?? "all";
  const list = filterPeople(data.people, { query, ministryId, access: accessFilter });
  const counts = accessCounts(data.people, { query, ministryId });

  const selectedId = uuid(params.pessoa);
  const selected = selectedId ? data.people.find((p) => p.id === selectedId) : undefined;
  const adding = params.novo === "1" && access.editsPeople;
  const panelOpen = adding || selected !== undefined;

  // Links keep the search and filters.
  const href = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (ministryId) next.set("ministerio", ministryId);
    if (accessFilter !== "all") next.set("acesso", ACCESS_SLUGS[accessFilter]);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    return qs ? `/gestao/pessoas?${qs}` : "/gestao/pessoas";
  };
  const listHref = href({ pessoa: null });
  const personHref = `${listHref}${listHref.includes("?") ? "&" : "?"}pessoa=`;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
      <section
        aria-label={copy.title}
        className={cn("min-w-0 flex-col gap-3", panelOpen ? "hidden lg:flex" : "flex")}
      >
        <Form action="/gestao/pessoas" className="flex flex-wrap items-end gap-2">
          <div className="flex min-w-48 grow flex-col gap-1.5">
            <label htmlFor="pessoas-busca" className="text-sm leading-5 font-medium">
              {copy.searchLabel}
            </label>
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-3.5 left-3 size-4 text-stone"
              />
              <input
                id="pessoas-busca"
                name="q"
                type="search"
                defaultValue={query}
                placeholder={copy.searchPlaceholder}
                className={cn(control, "pl-9")}
              />
            </div>
          </div>
          <div className="flex min-w-48 grow flex-col gap-1.5">
            <label htmlFor="pessoas-ministerio" className="text-sm leading-5 font-medium">
              {copy.ministryFilter}
            </label>
            <select
              id="pessoas-ministerio"
              name="ministerio"
              defaultValue={ministryId ?? ""}
              className={control}
            >
              <option value="">{copy.allMinistries}</option>
              {data.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.isGroup ? `${team.name} (${copy.groupTag})` : team.name}
                </option>
              ))}
            </select>
          </div>
          {accessFilter !== "all" && (
            <input type="hidden" name="acesso" value={ACCESS_SLUGS[accessFilter]} />
          )}
          <Button type="submit" variant="outline" className={secondary}>
            {copy.filter}
          </Button>
        </Form>

        <nav aria-label={copy.accessFilterLabel} className="flex flex-wrap gap-1.5">
          {ACCESS_FILTERS.map((filter) => (
            <Link
              key={filter}
              href={href({ acesso: filter === "all" ? null : ACCESS_SLUGS[filter], pessoa: null })}
              aria-current={filter === accessFilter ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-brass",
                filter === accessFilter
                  ? "border-ink bg-paper-sunk text-ink"
                  : "border-hairline bg-paper text-stone hover:text-ink",
              )}
            >
              {copy.accessFilters[filter]}
              <span className="tabular">{counts[filter]}</span>
            </Link>
          ))}
        </nav>

        {list.length === 0 ? (
          <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
            {data.people.length === 0 ? copy.emptyAll : copy.empty}
          </p>
        ) : (
          <ul className="stagger overflow-hidden rounded-[12px] border border-hairline bg-paper">
            {list.map((person) => {
              const contact = [person.phone && maskPhone(person.phone), person.email && copy.emailShort]
                .filter(Boolean)
                .join(" · ");
              const current = person.id === selected?.id;
              return (
                <li key={person.id} className="border-t border-hairline first:border-t-0">
                  <Link
                    href={href({ pessoa: person.id })}
                    aria-current={current ? "true" : undefined}
                    className={cn(
                      "grid gap-x-3 gap-y-1 px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] md:items-center",
                      current ? "bg-paper-sunk" : "hover:bg-paper-sunk",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <PersonAvatar name={person.name} photoPath={person.photoPath} size="md" />
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={cn(
                            "text-[15px] leading-[22px] font-medium",
                            person.id === access.personId && "font-semibold",
                          )}
                        >
                          {person.name}
                          {person.id === access.personId && (
                            <span className="sr-only"> ({t.common.me})</span>
                          )}
                        </span>
                        <RoleChip role={person.role} />
                      </span>
                    </span>
                    <span
                      className={cn("pl-[42px] text-sm leading-5 text-stone md:pl-0", !contact && "italic")}
                    >
                      {contact || copy.noContact}
                    </span>
                    <span className="pl-[42px] md:justify-self-end md:pl-0">
                      <PersonAccessChip access={person.access} active={person.active} />
                    </span>
                    {person.teams.length > 0 && (
                      <span className="pl-[42px] text-[13px] leading-[18px] text-stone md:col-span-3">
                        {teamsLine(person.teams)}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <aside
        aria-label={selected?.name ?? copy.form.title}
        className={cn(
          "min-w-0 flex-col gap-3 lg:sticky lg:top-20",
          panelOpen ? "flex" : "hidden lg:flex",
        )}
      >
        {panelOpen && (
          <Link
            href={href({ pessoa: null })}
            className="inline-flex min-h-11 items-center gap-1 self-start text-[15px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-brass lg:hidden"
          >
            <ChevronLeft aria-hidden className="size-4" />
            {copy.backToList}
          </Link>
        )}
        {adding ? (
          <section className="flex animate-fade-down flex-col gap-4 rounded-[12px] border border-hairline bg-paper p-4">
            <h2 className="font-display text-[22px] leading-7 font-medium">{copy.form.title}</h2>
            <PersonForm
              personId={null}
              initial={{ name: text(params.nome).slice(0, 120), phone: "", email: "", notes: "" }}
              personHref={personHref}
              cancelHref={href({ novo: null, nome: null })}
            />
          </section>
        ) : selected ? (
          <PersonDetail
            key={selected.id}
            person={selected}
            access={access}
            teams={data.teams}
            personHref={personHref}
            teamHref={(id) => `/gestao/pessoas?aba=ministerios&ministerio=${id}`}
          />
        ) : (
          <p className="rounded-[12px] border border-dashed border-hairline p-4 text-[15px] leading-[22px] text-stone">
            {copy.pickOne}
          </p>
        )}
      </aside>
    </div>
  );
}
