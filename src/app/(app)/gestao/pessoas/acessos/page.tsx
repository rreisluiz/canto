import { Suspense } from "react";
import type { Metadata } from "next";
import {
  Bell,
  BookOpen,
  CalendarDays,
  Eye,
  Library,
  Pencil,
  Plus,
  ScrollText,
  Send,
  Table2,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { LinkButton, SectionTitle } from "@/components/kit";
import { Loading } from "@/components/Loading";
import { EpopeiaMark } from "@/components/Logo";
import { GiveAccess } from "@/components/people/GiveAccess";
import { PeopleHead } from "@/components/people/PeopleHead";
import { grantText } from "@/components/people/PersonPanel";
import { RemoveAccess } from "@/components/people/RemoveAccess";
import { RestrictedNotice } from "@/components/RestrictedNotice";
import { getAccess } from "@/lib/auth";
import { ACCESS_AREAS, canConfigure, type AccessArea, type AccessLevel } from "@/lib/domain/access";
import type { AppRole } from "@/lib/domain/types";
import { loadGrants } from "@/lib/queries/grants";
import { loadPeople, type PeopleData } from "@/lib/queries/people";
import { loadSermonMinistryId } from "@/lib/queries/sermons";
import { t } from "@/i18n/pt-BR";

export const metadata: Metadata = { title: `${t.accessPage.title} · ${t.app.name}` };

const { accessPage: copy } = t;
const ICONS: Record<AccessArea, LucideIcon | null> = {
  agenda: CalendarDays,
  celebrations: null,
  sermon: ScrollText,
  schedules: Table2,
  repertoire: Library,
  communication: Bell,
  texts: BookOpen,
  people: UsersRound,
};
const DOES: Record<AccessLevel, LucideIcon> = { view: Eye, edit: Pencil, publish: Send };
const ROLES: AppRole[] = ["admin", "director", "secretary", "member"];

type Props = PageProps<"/gestao/pessoas/acessos">;

// "Quem pode o quê": what each role already gives, area by area, and the
// exceptions the technical admin added. Every leader reads it: a rule that
// nobody can see turns into a rumor.
export default function AccessPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <AccessList searchParams={searchParams} />
    </Suspense>
  );
}

/** Who sees, edits and publishes each area by role alone, in words. */
function byRole(
  data: PeopleData,
  sermonMinistryId: string | null,
): Record<AccessArea, { view: string; edit: string; publish: string | null; hint?: string }> {
  const { who } = copy;
  const leadersOf = (ministryId: string | undefined | null) =>
    data.members
      .filter((m) => m.ministryId === ministryId && m.isLeader)
      .flatMap((m) => data.people.find((p) => p.id === m.personId)?.name ?? [])
      .join(", ") || who.nobody;
  const media = leadersOf(data.teams.find((team) => team.area === "media")?.id);
  const worship = leadersOf(data.teams.find((team) => team.area === "worship")?.id);
  return {
    agenda: { view: who.members, edit: who.leaders, publish: who.leaders },
    celebrations: {
      view: who.members,
      edit: who.coordination,
      publish: who.coordination,
      hint: who.coordinationHint,
    },
    sermon: { view: who.sermonSees, edit: leadersOf(sermonMinistryId), publish: null },
    schedules: { view: who.members, edit: who.ownTeam, publish: null },
    repertoire: { view: who.members, edit: worship, publish: null },
    communication: { view: who.members, edit: media, publish: media },
    texts: { view: who.everyone, edit: who.writers(media), publish: media },
    people: { view: who.leaders, edit: who.secretary, publish: null },
  };
}

async function AccessList({ searchParams }: Pick<Props, "searchParams">) {
  const [access, params] = await Promise.all([getAccess(), searchParams]);
  if (!access.canManage) return <RestrictedNotice title={t.gestao.restrictedLeaders} />;
  const [data, grants, sermonMinistryId] = await Promise.all([
    loadPeople(),
    loadGrants(),
    loadSermonMinistryId(),
  ]);
  const gives = canConfigure(access, "access");
  const rules = byRole(data, sermonMinistryId);
  const nameOf = (id: string) => data.people.find((person) => person.id === id)?.name ?? "";
  const active = data.people.filter((person) => person.active);

  return (
    <>
      <PeopleHead
        title={copy.title}
        at="access"
        access={access}
        note={gives ? copy.intro : copy.introRead}
      >
        {gives && (
          <LinkButton href="/gestao/pessoas/acessos?dar=1" variant="default" scroll={false}>
            <Plus aria-hidden />
            {copy.give}
          </LinkButton>
        )}
      </PeopleHead>
      <div className="border-b border-line">
        {ACCESS_AREAS.map((area) => {
          const Icon = ICONS[area];
          const rule = rules[area];
          return (
            <section
              key={area}
              className="grid gap-x-6 gap-y-3 border-t border-line py-5 lg:grid-cols-[220px_minmax(0,1fr)]"
            >
              <h2 className="flex items-start gap-3 text-section font-extrabold">
                {Icon ? (
                  <Icon aria-hidden className="mt-1 size-6 shrink-0 text-primary" />
                ) : (
                  <EpopeiaMark className="mt-1 h-6 w-6 shrink-0" />
                )}
                {copy.areas[area]}
              </h2>
              <div>
                <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-3">
                  {(["view", "edit", "publish"] as const).map((level) => {
                    const DoesIcon = DOES[level];
                    return (
                      rule[level] && (
                        <div key={level} className="max-sm:grid max-sm:grid-cols-[7rem_minmax(0,1fr)] max-sm:items-baseline">
                          <dt className="flex items-center gap-2 text-sm text-soft">
                            <DoesIcon aria-hidden className="size-4" />
                            {copy.does[level]}
                          </dt>
                          <dd className="font-bold">{rule[level]}</dd>
                        </div>
                      )
                    );
                  })}
                </dl>
                {rule.hint && <p className="mt-1 text-sm text-soft">{rule.hint}</p>}
                <ul className="flex flex-col gap-2">
                  {grants
                    .filter((grant) => grant.area === area)
                    .map((grant) => {
                      const text = grantText(grant, data.teams);
                      return (
                        <li
                          key={grant.id}
                          className="mt-3 flex min-h-[52px] flex-wrap items-center justify-between gap-x-4 rounded-md bg-primary/10 px-4 py-1"
                        >
                          <span>
                            <b>{nameOf(grant.personId)}</b> {text}
                          </span>
                          {gives && (
                            <RemoveAccess id={grant.id} label={`${nameOf(grant.personId)} ${text}`} />
                          )}
                        </li>
                      );
                    })}
                </ul>
              </div>
            </section>
          );
        })}
      </div>
      <section className="mt-10">
        <SectionTitle>{copy.roles}</SectionTitle>
        <p className="mb-4 text-soft">{copy.rolesIntro}</p>
        <ul className="border-b border-line">
          {ROLES.map((role) => {
            const holders = active.filter((person) => person.role === role && person.hasLogin);
            return (
              <li
                key={role}
                className="grid gap-x-6 gap-y-1 border-t border-line py-4 lg:grid-cols-[220px_minmax(0,1fr)_minmax(0,0.6fr)]"
              >
                <h3 className="font-extrabold">{t.people.roles[role]}</h3>
                <p>{t.people.detail.roleHints[role]}</p>
                <p className="text-soft">
                  {role === "member" || holders.length === 0
                    ? copy.roleCount(holders.length)
                    : holders.map((person) => person.name).join(", ")}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
      {gives && typeof params.dar === "string" && (
        <GiveAccess
          key={params.dar}
          people={active.map((person) => ({
            id: person.id,
            name: person.name,
            teams: person.teams.map((team) => team.name).join(", "),
            hasLogin: person.hasLogin,
          }))}
          teams={data.teams
            .filter((team) => !team.archived && !team.isGroup)
            .map(({ id, name }) => ({ id, name }))}
          personId={active.some((person) => person.id === params.dar) ? params.dar : null}
          backHref="/gestao/pessoas/acessos"
        />
      )}
    </>
  );
}
