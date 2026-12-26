import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CrumbLink } from "@/components/CrumbLink";
import { Empty, PageHead, textLink } from "@/components/kit";
import { PrintButton } from "@/components/PrintButton";
import { ProgramSheet } from "@/components/ProgramSheet";
import { loadDay } from "@/components/saturday/loadDay";
import { getAccess, requirePerson } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const copy = t.sheet;

export const metadata: Metadata = { title: copy.title };

/**
 * The printed program, as it will come out on A4: "Para o público" (public
 * items only, no names) or "Para a equipe" (`?para=equipe`: preparation
 * items, apontamentos and who serves). "Salvar como PDF" is in the
 * browser's print dialog.
 */
export default function SheetPage(props: PageProps<"/celebracoes/[id]/folha">) {
  return (
    <Suspense fallback={<div aria-hidden className="h-[80vh] w-full max-w-[210mm] animate-pulse rounded-lg bg-sunken" />}>
      <Sheet {...props} />
    </Suspense>
  );
}

async function Sheet({ params, searchParams }: PageProps<"/celebracoes/[id]/folha">) {
  const [person, access, { id }, { para }] = await Promise.all([
    requirePerson(),
    getAccess(),
    params,
    searchParams,
  ]);
  const day = await loadDay(id, access);
  if (!day) notFound();
  const serves = day.teams.some((team) =>
    team.rows.some((row) =>
      row.assignments.some((a) => a.personId === person.id && a.status !== "declined"),
    ),
  );
  // Apontamentos and names are the team's: RLS hides them from the others too.
  const mayTeam = access.canManage || serves;
  const forTeam = mayTeam && para === "equipe";
  const href = `/celebracoes/${id}/folha`;

  return (
    <>
      <div className="no-print">
        <CrumbLink href={`/celebracoes/${id}`}>{t.nav.celebrations}</CrumbLink>
        <PageHead title={copy.title} />
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          {mayTeam && (
            <nav aria-label={copy.which} className="flex flex-wrap gap-x-6">
              {[
                { label: copy.forPublic, href, active: !forTeam },
                { label: copy.forTeam, href: `${href}?para=equipe`, active: forTeam },
              ].map((option) => (
                <Link
                  key={option.href}
                  href={option.href}
                  replace
                  scroll={false}
                  aria-current={option.active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center",
                    option.active ? "border-b-3 border-gold font-extrabold" : textLink,
                  )}
                >
                  {option.label}
                </Link>
              ))}
            </nav>
          )}
          <PrintButton label={copy.print} />
        </div>
      </div>
      {day.data.items.length === 0 ? (
        <Empty>{copy.empty}</Empty>
      ) : (
        <ProgramSheet day={day} forTeam={forTeam} showOpen={access.canManage} />
      )}
    </>
  );
}
