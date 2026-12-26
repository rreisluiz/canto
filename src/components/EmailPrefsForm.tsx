"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { saveEmailPrefs } from "@/lib/actions/notifications";
import { EMAIL_PREF_KEYS, type EmailPrefKey, type EmailPrefs } from "@/lib/domain/notifications";
import { t } from "@/i18n/pt-BR";

const copy = t.profile.notifications;

/**
 * Meu perfil › Notificações (Step 6.5): one checkbox per kind of email, with
 * a line saying what it sends; each change saves at once ("Guardado"), like
 * the team checkboxes. "Resumo para líderes" only for leaders.
 */
export function EmailPrefsForm({ prefs, leader }: { prefs: EmailPrefs; leader: boolean }) {
  const id = useId();
  const [values, setValues] = useState(prefs);
  const [saved, setSaved] = useState(0);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();
  const keys = EMAIL_PREF_KEYS.filter((key) => leader || key !== "lideranca");

  const toggle = (key: EmailPrefKey, on: boolean) => {
    const next = { ...values, [key]: on };
    setValues(next);
    startTransition(async () => {
      setError(false);
      const failed = await saveEmailPrefs(next);
      if (failed) {
        setError(true);
        setValues(values);
      } else setSaved((n) => n + 1);
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <ul className="border-y border-line [&>li+li]:border-t [&>li+li]:border-line">
        {keys.map((key) => (
          <li key={key}>
            <label htmlFor={`${id}-${key}`} className="flex min-h-12 cursor-pointer items-start gap-4 py-3">
              <input
                id={`${id}-${key}`}
                type="checkbox"
                checked={values[key]}
                disabled={pending}
                onChange={(e) => toggle(key, e.target.checked)}
                aria-describedby={`${id}-${key}-hint`}
                className="mt-1 size-6 shrink-0 accent-primary"
              />
              <span className="flex flex-col">
                <span className="font-semibold">{copy.kinds[key].label}</span>
                <span id={`${id}-${key}-hint`} className="text-sm text-soft">
                  {copy.kinds[key].hint}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="min-h-5" aria-live="polite">
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
            <CircleAlert aria-hidden className="size-4" />
            {copy.error}
          </p>
        ) : (
          saved > 0 && (
            <p key={saved} role="status" className="inline-flex items-center gap-1.5 text-sm text-ok">
              <CircleCheck aria-hidden className="size-4 animate-pop" />
              {copy.saved}
            </p>
          )
        )}
      </div>
    </div>
  );
}
