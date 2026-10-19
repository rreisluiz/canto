"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Plus } from "lucide-react";
import { Disclosure } from "@/components/Disclosure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createGroup } from "@/lib/actions/teams";
import { t } from "@/i18n/pt-BR";

const control =
  "min-h-11 w-full rounded-[8px] border border-hairline bg-paper px-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-brass";

/** "+ Novo grupo" (admin): a name, then the new group opens (`teamHref` + its id). */
export function NewGroupForm({ teamHref }: { teamHref: string }) {
  const id = useId();
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Disclosure
      summary={
        <span className="inline-flex items-center gap-1.5 text-sm">
          <Plus aria-hidden className="size-4" />
          {t.teams.newGroup}
        </span>
      }
      className="px-2"
      contentClassName="flex flex-col gap-2 px-1 pb-2"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            setError(null);
            const answer = await createGroup({ name });
            if (answer.status === "error") setError(answer.message);
            else if (answer.id) router.push(`${teamHref}${answer.id}`);
          });
        }}
        className="flex flex-col gap-2"
      >
        <label htmlFor={`${id}-name`} className="text-sm leading-5 font-medium">
          {t.teams.newGroupName}
        </label>
        <Input
          id={`${id}-name`}
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          className={control}
        />
        <Button
          type="submit"
          variant="outline"
          disabled={pending}
          className="h-11 self-start border-hairline bg-paper text-[15px] text-ink shadow-none hover:bg-paper-sunk"
        >
          {t.teams.create}
        </Button>
        {error && (
          <p role="alert" className="flex items-start gap-1.5 text-sm leading-5 text-wine">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
      </form>
    </Disclosure>
  );
}
