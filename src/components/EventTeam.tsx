"use client";

import { useState } from "react";
import { UserRoundPlus } from "lucide-react";
import { AssignDialog } from "@/components/AssignDialog";
import type { AssignContext } from "@/components/ProgramEditor";
import { TeamList } from "@/components/TeamList";
import { Button } from "@/components/ui/button";
import type { TeamGroup } from "@/lib/domain/assignments";
import type { TeamAssignment } from "@/lib/domain/types";
import type { EditorAssignment } from "@/lib/queries/programacao";
import { t } from "@/i18n/pt-BR";

/**
 * The editor's "Equipe do evento": everyone assigned, by ministry, each
 * with their WhatsApp link when they have a phone, and for leaders and admin
 * "+ Pessoa" to staff the whole event (no program item: Recepção, Epokids…).
 */
export function EventTeam({
  eventId,
  startsAt,
  endsAt,
  team,
  eventAssignments,
  assign,
  waLinks,
  meId,
}: {
  eventId: string;
  startsAt: Date;
  endsAt: Date;
  team: TeamGroup<TeamAssignment>[];
  eventAssignments: EditorAssignment[];
  assign: AssignContext | null;
  /** Person id → `wa.me` link with their personal message. */
  waLinks?: Record<string, string>;
  meId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section aria-labelledby="equipe" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="equipe" className="font-display text-lg leading-6 font-medium">
          {t.programEditor.teamTitle}
        </h2>
        {assign && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(true)}
            aria-label={t.assign.addPersonTo(t.assign.eventWide)}
            className="h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
          >
            <UserRoundPlus aria-hidden />
            {t.assign.addPerson}
          </Button>
        )}
      </div>
      {team.length > 0 ? (
        <TeamList groups={team} meId={meId} waLinks={waLinks} />
      ) : (
        <p className="rounded-[12px] border border-hairline bg-paper p-4 text-[15px] leading-[22px] text-stone">
          {t.programEditor.teamEmpty}
        </p>
      )}
      {assign && open && (
        <AssignDialog
          eventId={eventId}
          target={{
            itemId: null,
            title: t.assign.eventWide,
            startsAt,
            endsAt,
            neededPositionId: null,
            assignments: eventAssignments,
          }}
          positions={assign.positions}
          editableMinistryIds={assign.editableMinistryIds}
          options={assign.options}
          canRegister={assign.canRegister}
          meId={meId}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
