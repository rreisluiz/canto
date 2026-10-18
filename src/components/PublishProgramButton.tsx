"use client";

import { useState, useTransition } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publishProgram } from "@/lib/actions/program";
import { t } from "@/i18n/pt-BR";

/** "Publicar programação": the page's primary button while the program is a rascunho. */
export function PublishProgramButton({ eventId }: { eventId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const answer = await publishProgram({ eventId });
            if (answer.status === "error") setError(answer.message);
          })
        }
        className="h-11 w-full text-[15px] sm:w-auto"
      >
        {pending ? t.programEditor.publishing : t.programEditor.publish}
      </Button>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-wine">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
