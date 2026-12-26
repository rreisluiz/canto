"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { fieldClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

/** "Minha equipe": which team comes first; kept in the URL (`?equipe=`). */
export function TeamSelect({
  value,
  teams,
  allowAll,
}: {
  value: string;
  teams: { id: string; name: string }[];
  allowAll: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2.5 font-bold">
      {t.schedule.myTeam}
      <select
        value={value}
        disabled={pending}
        onChange={(event) => {
          const next = new URLSearchParams(params);
          if (event.target.value) next.set("equipe", event.target.value);
          else next.delete("equipe");
          startTransition(() => router.replace(`${pathname}?${next}`, { scroll: false }));
        }}
        className={cn(fieldClass, "w-auto")}
      >
        {allowAll && <option value="">{t.schedule.allTeams}</option>}
        {teams.map((team) => (
          <option key={team.id} value={team.id}>
            {team.name}
          </option>
        ))}
      </select>
    </label>
  );
}
