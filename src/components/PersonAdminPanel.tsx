"use client";

import { useId, useState, useTransition } from "react";
import { Ban, CircleAlert, CircleCheck, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setPersonAccess, type PeopleResult } from "@/lib/actions/people";
import type { AppRole } from "@/lib/domain/types";
import { t } from "@/i18n/pt-BR";
import { fieldClass } from "@/components/ui/input";

const { detail, roles } = t.people;
const control = fieldClass;
const secondary =
  "h-11 border-line bg-surface text-base text-ink shadow-none hover:bg-sunken";
const ROLES: AppRole[] = ["member", "secretary", "director", "admin"];

/**
 * Admin only: the person's Papel no app (Membro · Secretaria ·
 * Administrador, each with what it does) and Desativar (asked first) or
 * Reativar. The last active admin stays (the server says why).
 */
export function PersonAdminPanel({
  personId,
  name,
  role,
  active,
}: {
  personId: string;
  name: string;
  role: AppRole;
  active: boolean;
}) {
  const id = useId();
  const [chosen, setChosen] = useState<AppRole>(role);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = (change: { role: AppRole; active: boolean }, after?: () => void) =>
    startTransition(async () => {
      setError(null);
      setSaved(false);
      const answer: PeopleResult = await setPersonAccess({ personId, ...change });
      if (answer.status === "error") setError(answer.message);
      else after?.();
    });

  return (
    <div className="flex flex-col gap-4">
      {active && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-role`} className="text-sm font-medium">
            {detail.role}
          </label>
          <div className="flex gap-2">
            <select
              id={`${id}-role`}
              value={chosen}
              onChange={(e) => {
                setChosen(e.target.value as AppRole);
                setSaved(false);
              }}
              aria-describedby={`${id}-role-hint`}
              className={control}
            >
              {ROLES.map((value) => (
                <option key={value} value={value}>
                  {roles[value]}
                </option>
              ))}
            </select>
            {chosen !== role && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => run({ role: chosen, active }, () => setSaved(true))}
                className={`${secondary} animate-fade-down`}
              >
                {detail.saveRole}
              </Button>
            )}
          </div>
          <p id={`${id}-role-hint`} className="text-xs text-soft">
            {detail.roleHints[chosen]}
          </p>
          {saved && (
            <p role="status" className="inline-flex items-center gap-1.5 text-sm text-ok">
              <CircleCheck aria-hidden className="size-4 animate-pop" />
              {detail.saved}
            </p>
          )}
        </div>
      )}

      {asking ? (
        <div className="flex animate-fade-down flex-col gap-2 rounded-md bg-danger-tint px-3 py-3">
          <p className="text-sm font-semibold text-danger">{detail.deactivateTitle(name)}</p>
          <p className="text-sm text-ink">{detail.deactivateBody}</p>
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={pending}
              onClick={() => run({ role, active: false }, () => setAsking(false))}
              className="bg-danger text-surface hover:bg-danger/90"
            >
              {detail.deactivate}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAsking(false)}
             
            >
              {detail.keep}
            </Button>
          </div>
        </div>
      ) : active ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setError(null);
            setAsking(true);
          }}
          className="self-start text-danger hover:bg-danger-tint hover:text-danger"
        >
          <Ban aria-hidden />
          {detail.deactivate}
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => run({ role, active: true })}
          className={`${secondary} self-start`}
        >
          <RotateCcw aria-hidden />
          {detail.reactivate}
        </Button>
      )}

      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
