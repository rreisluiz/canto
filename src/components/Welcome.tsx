import Link from "next/link";
import { ChevronRight, Clock } from "lucide-react";
import { PersonAvatar } from "@/components/PersonName";
import type { Person } from "@/lib/auth";
import type { MyMinistry } from "@/lib/domain/ministries";
import { firstName } from "@/lib/domain/people";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** A role as a neutral chip ("Administrador", "Líder"): never brass (DESIGN rule 2). */
function RoleTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-[6px] bg-paper-sunk px-2 py-0.5 text-xs leading-4 font-medium text-ink">
      {children}
    </span>
  );
}

/** The top of Início: my photo (to Meu perfil), "Olá, Luiz" (+ "Administrador" or "Secretaria"). */
export function Greeting({ person }: { person: Person }) {
  return (
    <div className="flex items-center gap-3">
      <Link
        href="/perfil"
        aria-label={t.profile.link}
        className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-brass"
      >
        <PersonAvatar name={person.name} photoPath={person.photoPath} size="lg" />
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="font-display text-[32px] leading-[38px] font-medium">
          {t.home.greeting(firstName(person.name))}
        </h1>
        {person.role !== "member" && <RoleTag>{t.people.roles[person.role]}</RoleTag>}
      </div>
    </div>
  );
}

/**
 * A card with my ministries and positions ("Louvor · Vocal, Teclado" +
 * "Líder") and how many escalas wait for my answer, linking to Minhas
 * escalas. Nothing when it would be empty.
 */
export function MyMinistries({
  ministries,
  awaiting,
  className,
}: {
  ministries: MyMinistry[];
  /** Events with a pending answer of mine (`eventsAwaitingAnswer`). */
  awaiting: number;
  className?: string;
}) {
  return (
    <>
      {(ministries.length > 0 || awaiting > 0) && (
        <section
          aria-label={t.home.myMinistries}
          className={cn(
            "flex flex-col gap-3 rounded-[12px] border border-hairline bg-paper p-4",
            className,
          )}
        >
          {ministries.length > 0 && (
            <ul className="stagger flex flex-col gap-1.5">
              {ministries.map(({ ministry, isLeader, positions }) => (
                <li
                  key={ministry.id}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] leading-[22px]"
                >
                  <span>
                    <span className="font-medium">{ministry.name}</span>
                    {positions.length > 0 && (
                      <span className="text-stone"> · {positions.join(", ")}</span>
                    )}
                  </span>
                  {isLeader && <RoleTag>{t.home.leader}</RoleTag>}
                </li>
              ))}
            </ul>
          )}

          {awaiting > 0 && (
            <Link
              href="/minhas-escalas"
              className="-mb-2 flex min-h-11 items-center gap-2 text-sm font-medium text-ink not-first:border-t not-first:border-hairline hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-brass"
            >
              <Clock aria-hidden className="size-4 shrink-0 text-amber" />
              {t.home.awaitingAnswer(awaiting)}
              <ChevronRight aria-hidden className="ml-auto size-4 shrink-0 text-stone" />
            </Link>
          )}
        </section>
      )}
    </>
  );
}
