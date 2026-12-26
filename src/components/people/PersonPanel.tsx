import Link from "next/link";
import { Eye, KeyRound, Lock, Pencil, Plus, Send, Users, type LucideIcon } from "lucide-react";
import { AddToTeam } from "@/components/AddToTeam";
import { InviteButton } from "@/components/InviteButton";
import { Facts, LinkButton, SectionTitle, textLink } from "@/components/kit";
import { RemoveAccess } from "@/components/people/RemoveAccess";
import { SendAppLink } from "@/components/people/SendAppLink";
import { PersonAccessChip, RoleChip } from "@/components/PersonAccessChip";
import { PersonAdminPanel } from "@/components/PersonAdminPanel";
import { PersonForm } from "@/components/PersonForm";
import { PersonAvatar } from "@/components/PersonName";
import { PhotoInput } from "@/components/PhotoInput";
import { canConfigure, canEditMinistry, type Access } from "@/lib/domain/access";
import { firstName } from "@/lib/domain/people";
import { canEditPerson, canEditPhoto, canInvitePerson, inviteOffer } from "@/lib/domain/team";
import { formatDayMonth } from "@/lib/domain/time";
import type { GivenAccess } from "@/lib/queries/grants";
import type { PersonRecord, TeamOption } from "@/lib/queries/people";
import { t } from "@/i18n/pt-BR";

const { detail, accessHint } = t.people;
const { named, also, schedulesOf } = t.accessPage;

function hintFor(person: PersonRecord): string {
  if (!person.active) return accessHint.inactive;
  if (person.access === "active") return accessHint.active;
  if (person.access === "invited") {
    return accessHint.invited(person.invitedAt ? formatDayMonth(person.invitedAt) : null);
  }
  return person.email ? accessHint.noneWithEmail : accessHint.noneNoEmail;
}

/** "também edita as Escalas de Louvor" */
export function grantText(grant: Pick<GivenAccess, "area" | "level" | "ministryId">, teams: readonly TeamOption[]): string {
  const team = teams.find((one) => one.id === grant.ministryId);
  const area = grant.area === "schedules" && team ? schedulesOf(team.name) : named[grant.area];
  return also[grant.level](area);
}

function Can({ icon: Icon, note, action, children }: {
  icon: LucideIcon;
  note?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-1.5">
      <Icon aria-hidden className="mt-1 size-5 shrink-0 text-primary" />
      <span className="min-w-0 grow">
        {children}
        {note && <span className="block text-sm text-soft">{note}</span>}
      </span>
      {action}
    </li>
  );
}

/**
 * One person: photo, contacts (a form for Secretaria and admins, words for
 * the other leaders), where they serve, what they can do and why, the
 * invitation, and for the admins the role and Desativar.
 */
export function PersonPanel({
  person,
  access,
  teams,
  grants,
  nameOf,
}: {
  person: PersonRecord;
  access: Access;
  teams: TeamOption[];
  /** The accesses given to this person. */
  grants: GivenAccess[];
  nameOf: (personId: string) => string | null;
}) {
  const editable = canEditPerson(access);
  const givesAccess = canConfigure(access, "access");
  const addOptions = teams
    .filter(
      (team) =>
        !team.archived && canEditMinistry(access, team.id) && !person.ministryIds.includes(team.id),
    )
    .map(({ id, name, isGroup }) => ({ id, name, isGroup }));
  const offer = canInvitePerson(access, person.ministryIds) ? inviteOffer(person) : null;
  const first = firstName(person.name);

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-3">
        {canEditPhoto(access, person.id) ? (
          <PhotoInput personId={person.id} name={person.name} photoPath={person.photoPath} />
        ) : (
          <PersonAvatar name={person.name} photoPath={person.photoPath} size="xl" />
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <PersonAccessChip access={person.access} active={person.active} />
          <RoleChip role={person.role} />
        </div>
        <p className="text-sm text-soft">{hintFor(person)}</p>
      </div>

      {editable ? (
        <PersonForm
          key={person.id}
          personId={person.id}
          initial={{
            name: person.name,
            phone: person.phone ?? "",
            email: person.email ?? "",
            notes: person.notes ?? "",
          }}
          emailLocked={person.hasLogin}
          personHref="/gestao/pessoas?pessoa="
        />
      ) : (
        <div>
          <Facts
            items={[
              { label: detail.phone, value: person.phone ?? detail.noPhone },
              { label: detail.email, value: person.email ?? detail.noEmail },
              ...(person.notes ? [{ label: detail.notes, value: person.notes }] : []),
            ]}
          />
          <p className="mt-3 flex items-start gap-2 text-sm text-soft">
            <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
            {detail.readOnly}
          </p>
        </div>
      )}

      <section>
        <SectionTitle>{detail.ministries}</SectionTitle>
        {person.teams.length === 0 ? (
          <p className="text-soft">{detail.noMinistries}</p>
        ) : (
          <dl className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] gap-x-4 gap-y-1">
            {person.teams.map((team) => (
              <div key={team.ministryId} className="contents">
                <dt>
                  <Link href={`/gestao/pessoas/ministerios/${team.ministryId}`} className={textLink}>
                    {team.name}
                  </Link>
                </dt>
                <dd className="self-center font-bold">
                  {[team.isLeader && detail.leader, ...team.positions].filter(Boolean).join(", ") ||
                    detail.member}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {person.active && addOptions.length > 0 && (
          <div className="mt-4">
            <AddToTeam
              key={addOptions.map((o) => o.id).join()}
              personId={person.id}
              options={addOptions}
            />
          </div>
        )}
      </section>

      {person.active && (
        <section>
          <SectionTitle>{detail.can(first)}</SectionTitle>
          <ul>
            {person.hasLogin ? (
              <Can icon={Eye}>{detail.sees}</Can>
            ) : (
              <Can icon={Send}>{detail.noApp}</Can>
            )}
            {person.role !== "member" && (
              <Can icon={KeyRound} note={detail.roleHints[person.role]}>
                {t.people.roles[person.role]}
              </Can>
            )}
            {person.teams
              .filter((team) => team.isLeader)
              .map((team) => (
                <Can key={team.ministryId} icon={Users}>
                  {detail.leads(team.name)}
                </Can>
              ))}
            {grants.map((grant) => {
              const text = grantText(grant, teams);
              return (
                <Can
                  key={grant.id}
                  icon={grant.level === "view" ? Eye : Pencil}
                  note={detail.given(
                    grant.grantedBy ? nameOf(grant.grantedBy) : null,
                    formatDayMonth(grant.grantedAt),
                  )}
                  action={givesAccess && <RemoveAccess id={grant.id} label={`${first} ${text}`} />}
                >
                  {text.charAt(0).toUpperCase() + text.slice(1)}
                </Can>
              );
            })}
          </ul>
          {givesAccess && (
            <LinkButton href={`/gestao/pessoas/acessos?dar=${person.id}`} className="mt-3">
              <Plus aria-hidden />
              {detail.giveMore}
            </LinkButton>
          )}
        </section>
      )}

      {person.active && (
        <section className="flex flex-wrap items-start gap-3 border-t border-line pt-5">
          <SendAppLink name={person.name} phone={person.phone} email={person.email} />
          {offer === "needs_email" ? (
            <p className="text-sm text-soft">{t.people.invite.needsEmail}</p>
          ) : (
            offer && <InviteButton personId={person.id} resend={offer === "resend"} />
          )}
        </section>
      )}

      {access.isAdmin && (
        <section className="border-t border-line pt-5">
          <SectionTitle>{detail.adminTitle}</SectionTitle>
          <PersonAdminPanel
            key={`${person.id}|${person.role}|${person.active}`}
            personId={person.id}
            name={person.name}
            role={person.role}
            active={person.active}
            canSetRole={givesAccess}
          />
        </section>
      )}
    </div>
  );
}
