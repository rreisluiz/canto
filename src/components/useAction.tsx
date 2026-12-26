"use client";

import { useState, useTransition } from "react";
import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { ErrorText } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { attempt } from "@/lib/attempt";
import { t } from "@/i18n/pt-BR";

/** What a small Server Action answers: null when it worked, else what to say. */
export type ActionAnswer = string | null;

/** Runs a Server Action: `pending` while it goes, `error` when it says no or can't be reached. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<ActionAnswer | void>, done?: () => void) =>
    startTransition(async () => {
      const answer = (await attempt(action, t.common.notSent)) ?? null;
      setError(answer);
      if (answer === null) done?.();
    });
  return { pending, error, setError, run };
}

/** A button that runs one bound Server Action and says, under it, when it fails. */
export function ActionButton({
  action,
  done,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick" | "type"> & {
  action: () => Promise<ActionAnswer | void>;
  done?: () => void;
  children: ReactNode;
}) {
  const { pending, error, run } = useAction();
  return (
    <span className="inline-flex max-w-full flex-col items-start gap-2">
      <Button type="button" disabled={pending} aria-busy={pending} onClick={() => run(action, done)} {...props}>
        {pending && <LoaderCircle aria-hidden className="animate-spin" />}
        {children}
      </Button>
      {error && <ErrorText>{error}</ErrorText>}
    </span>
  );
}
