"use client";

import { useId, useState, useTransition } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { saveEmailPrefs } from "@/lib/actions/notifications";
import { EMAIL_PREF_KEYS, type EmailPrefKey, type EmailPrefs } from "@/lib/domain/notifications";
import { t } from "@/i18n/pt-BR";

const copy = t.profile.notifications;

/**
 * Meu perfil › Notificações (Step 6.5): one switch per kind of email, with
 * a line saying what it sends; each change saves at once ("Salvo"), like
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
      <ul className="flex flex-col divide-y divide-hairline">
        {keys.map((key) => (
          <li key={key}>
            <label
              htmlFor={`${id}-${key}`}
              className="flex min-h-11 cursor-pointer items-start justify-between gap-4 py-3"
            >
              <span className="flex flex-col">
                <span className="text-[15px] leading-[22px] font-medium">{copy.kinds[key].label}</span>
                <span id={`${id}-${key}-hint`} className="text-sm leading-5 text-stone">
                  {copy.kinds[key].hint}
                </span>
              </span>
              {/* A checkbox drawn as a switch: the browser keeps its keyboard and screen reader behavior. */}
              <input
                id={`${id}-${key}`}
                type="checkbox"
                role="switch"
                checked={values[key]}
                disabled={pending}
                onChange={(e) => toggle(key, e.target.checked)}
                aria-describedby={`${id}-${key}-hint`}
                className="relative mt-0.5 h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-hairline transition-colors duration-200 ease-soft before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-paper before:shadow-sm before:transition-transform before:duration-200 before:ease-soft checked:bg-ink checked:before:translate-x-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
              />
            </label>
          </li>
        ))}
      </ul>
      <div className="min-h-5" aria-live="polite">
        {error ? (
          <p role="alert" className="flex items-center gap-1.5 text-sm text-wine">
            <CircleAlert aria-hidden className="size-4" />
            {copy.error}
          </p>
        ) : (
          saved > 0 && (
            <p key={saved} role="status" className="inline-flex items-center gap-1.5 text-sm text-olive">
              <CircleCheck aria-hidden className="size-4 animate-pop" />
              {copy.saved}
            </p>
          )
        )}
      </div>
    </div>
  );
}
