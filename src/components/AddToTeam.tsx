"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addToTeam } from "@/lib/actions/teams";
import { t } from "@/i18n/pt-BR";

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";
const secondary =
  "h-11 border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk";

/**
 * "+ Adicionar a um ministério ou grupo" on a person: the ministries and
 * groups I lead (all for the admin) where they aren't yet. Positions and
 * Líder are marked in Ministérios e grupos.
 */
export function AddToTeam({
  personId,
  options,
}: {
  personId: string;
  options: { id: string; name: string; isGroup: boolean }[];
}) {
  const id = useId();
  const [ministryId, setMinistryId] = useState(options[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (options.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${id}-team`} className="text-sm leading-5 font-medium">
        {t.people.detail.addTo}
      </label>
      <div className="flex gap-2">
        <select
          id={`${id}-team`}
          value={ministryId}
          onChange={(e) => setMinistryId(e.target.value)}
          className={control}
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.isGroup ? `${option.name} (${t.people.groupTag})` : option.name}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          disabled={pending || !ministryId}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const answer = await addToTeam({ ministryId, personId });
              if (answer.status === "error") setError(answer.message);
            })
          }
          className={secondary}
        >
          <Plus aria-hidden />
          {t.people.detail.addToButton}
        </Button>
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
