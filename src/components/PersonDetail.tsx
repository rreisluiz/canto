import Link from "next/link";
import { Lock, MessageCircle } from "lucide-react";
import { AddToTeam } from "@/components/AddToTeam";
import { InviteButton } from "@/components/InviteButton";
import { PersonAccessChip, RoleChip } from "@/components/PersonAccessChip";
import { PersonAdminPanel } from "@/components/PersonAdminPanel";
import { PersonForm } from "@/components/PersonForm";
import { PersonAvatar } from "@/components/PersonName";
import { PhotoInput } from "@/components/PhotoInput";
import type { Access } from "@/lib/domain/access";
import { canEditMinistry } from "@/lib/domain/access";
import { canEditPerson, canEditPhoto, canInvitePerson, inviteOffer } from "@/lib/domain/team";
import { formatDayMonth } from "@/lib/domain/time";
import { buildWaMeUrl } from "@/lib/domain/whatsapp";
import type { PersonRecord, TeamOption } from "@/lib/queries/people";
import { t } from "@/i18n/pt-BR";

const { detail, accessHint } = t.people;
const sectionTitle = "text-xs leading-4 font-semibold tracking-wide text-stone uppercase";

function hintFor(person: PersonRecord): string {
  if (!person.active) return accessHint.inactive;
  if (person.access === "active") return accessHint.active;
  if (person.access === "invited") {
    return accessHint.invited(person.invitedAt ? formatDayMonth(person.invitedAt) : null);
  }
  return person.email ? accessHint.noneWithEmail : accessHint.noneNoEmail;
}

/**
 * One person in Pessoas (mockup "Gestão · Pessoas", the side panel): photo,
 * name, role and access with what it means; contacts (a form for
 * Secretaria and admin, read-only with WhatsApp for leaders); ministries
 * and groups, and "+ Adicionar a um ministério ou grupo" for the ones I
 * lead; "Convidar para o app" for the person's ministry leaders and admin;
 * Papel and Desativar for the admin.
 */
export function PersonDetail({
  person,
  access,
  teams,
  personHref,
  teamHref,
}: {
  person: PersonRecord;
  access: Access;
  teams: TeamOption[];
  /** Where a person opens, before their id (the duplicate warning). */
  personHref: string;
  /** A ministry or group in Ministérios e grupos. */
  teamHref: (ministryId: string) => string;
}) {
  const editable = canEditPerson(access);
  const waLink = buildWaMeUrl(person.phone, "");
  const addOptions = teams
    .filter((team) => canEditMinistry(access, team.id) && !person.ministryIds.includes(team.id))
    .map(({ id, name, isGroup }) => ({ id, name, isGroup }));
  const offer = canInvitePerson(access, person.ministryIds) ? inviteOffer(person) : null;

  return (
    <article
      aria-label={person.name}
      className="flex animate-fade-down flex-col gap-5 rounded-[12px] border border-hairline bg-paper p-4"
    >
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-[22px] leading-7 font-medium">{person.name}</h2>
          <RoleChip role={person.role} />
          <PersonAccessChip access={person.access} active={person.active} />
        </div>
        {canEditPhoto(access, person.id) ? (
          <PhotoInput personId={person.id} name={person.name} photoPath={person.photoPath} />
        ) : (
          <PersonAvatar name={person.name} photoPath={person.photoPath} size="xl" />
        )}
        <p className="rounded-[8px] bg-paper-sunk px-3 py-2 text-[13px] leading-[18px] text-stone">
          {hintFor(person)}
        </p>
      </header>

      <section aria-labelledby={`contatos-${person.id}`} className="flex flex-col gap-3">
        <h3 id={`contatos-${person.id}`} className={sectionTitle}>
          {t.profile.contacts}
        </h3>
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
            personHref={personHref}
          />
        ) : (
          <>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm leading-5">
              <dt className="text-stone">{detail.phone}</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="tabular">{person.phone ?? detail.noPhone}</span>
                {waLink && (
                  <a
                    href={waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${detail.whatsapp(person.name)} ${t.common.opensInNewTab}`}
                    className="relative inline-flex text-stone after:absolute after:-inset-3.5 hover:text-ink focus-visible:outline-2 focus-visible:outline-brass"
                  >
                    <MessageCircle aria-hidden className="size-4" />
                  </a>
                )}
              </dd>
              <dt className="text-stone">{detail.email}</dt>
              <dd className="break-all">{person.email ?? detail.noEmail}</dd>
              {person.notes && (
                <>
                  <dt className="text-stone">{detail.notes}</dt>
                  <dd className="whitespace-pre-line">{person.notes}</dd>
                </>
              )}
            </dl>
            <p className="flex items-start gap-2 text-xs leading-4 text-stone">
              <Lock aria-hidden className="size-3.5 shrink-0" />
              {detail.readOnly}
            </p>
          </>
        )}
      </section>

      <section aria-labelledby={`ministerios-${person.id}`} className="flex flex-col gap-3">
        <h3 id={`ministerios-${person.id}`} className={sectionTitle}>
          {detail.ministries}
        </h3>
        {person.teams.length === 0 ? (
          <p className="text-sm leading-5 text-stone">{detail.noMinistries}</p>
        ) : (
          <ul className="stagger flex flex-col">
            {person.teams.map((team) => (
              <li
                key={team.ministryId}
                className="flex items-start justify-between gap-3 border-t border-hairline py-2 first:border-t-0"
              >
                <span className="flex min-w-0 flex-col">
                  <Link
                    href={teamHref(team.ministryId)}
                    className="self-start text-sm leading-5 font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brass"
                  >
                    {team.name}
                    {team.isGroup && (
                      <span className="font-normal text-stone"> · {t.people.groupTag}</span>
                    )}
                  </Link>
                  {team.positions.length > 0 && (
                    <span className="text-[13px] leading-[18px] text-stone">
                      {team.positions.join(", ")}
                    </span>
                  )}
                </span>
                <span className="inline-flex shrink-0 items-center rounded-[6px] border border-hairline px-1.5 py-0.5 text-xs leading-4 font-medium text-ink">
                  {team.isLeader ? detail.leader : detail.member}
                </span>
              </li>
            ))}
          </ul>
        )}
        {person.active && (
          <AddToTeam
            key={addOptions.map((o) => o.id).join()}
            personId={person.id}
            options={addOptions}
          />
        )}
      </section>

      {offer && (
        <section className="flex flex-col gap-2 border-t border-hairline pt-4">
          {offer === "needs_email" ? (
            <p className="text-sm leading-5 text-stone">{t.people.invite.needsEmail}</p>
          ) : (
            <InviteButton personId={person.id} resend={offer === "resend"} />
          )}
        </section>
      )}

      {access.isAdmin && (
        <section className="border-t border-hairline pt-4">
          <PersonAdminPanel
            key={`${person.id}|${person.role}|${person.active}`}
            personId={person.id}
            name={person.name}
            role={person.role}
            active={person.active}
          />
        </section>
      )}
    </article>
  );
}
