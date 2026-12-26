"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { saveTheme } from "@/lib/actions/theme";
import { THEME_PREFS, nextTheme, parseTheme, type ThemePref } from "@/lib/domain/theme";
import { applyTheme, readThemeCookie, setThemeCookie } from "@/lib/theme-client";
import { cn } from "@/lib/utils";
import { t } from "@/i18n/pt-BR";

const icons: Record<ThemePref, LucideIcon> = { claro: Sun, escuro: Moon, sistema: Monitor };

/** Draw, remember on this device, and save on my row (my other devices follow). */
function useThemeChange(initial: ThemePref) {
  const [pref, setPref] = useState(initial);
  const [, startTransition] = useTransition();
  const change = (next: ThemePref) => {
    setPref(next);
    applyTheme(next);
    setThemeCookie(next);
    startTransition(async () => {
      await saveTheme(next);
    });
  };
  return [pref, change] as const;
}

/**
 * On every app page (the header): when this device's cookie says another
 * theme than the one saved on me (chosen on another device, or a first
 * login here), the saved one wins and the cookie follows. Draws nothing.
 */
export function ThemeSync({ saved }: { saved: ThemePref }) {
  useEffect(() => {
    if (readThemeCookie() === saved) return;
    setThemeCookie(saved);
    applyTheme(saved);
  }, [saved]);
  return null;
}

/** The user card's button: Claro, Escuro, Sistema in turn, its icon showing the current one. */
export function ThemeButton({ saved }: { saved: ThemePref }) {
  const [pref, change] = useThemeChange(saved);
  const Icon = icons[pref];
  const label = t.theme.switchTo(t.theme.options[pref]);
  return (
    <button
      type="button"
      onClick={() => change(nextTheme(pref))}
      aria-label={label}
      title={label}
      className="inline-flex size-11 items-center justify-center rounded-md hover:bg-on-night/10 focus-visible:outline-3 focus-visible:outline-gold"
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

/** Meu perfil › Tema: Claro · Escuro · Sistema, saved on the click. */
export function ThemeChoice({ saved }: { saved: ThemePref }) {
  const id = useId();
  const [pref, change] = useThemeChange(parseTheme(saved));
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={`${id}-hint`}>
      <legend className="sr-only">{t.theme.label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {THEME_PREFS.map((option) => {
          const Icon = icons[option];
          return (
            <label
              key={option}
              className={cn(
                "flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] px-4 font-semibold transition-colors has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-gold",
                pref === option
                  ? "border-primary bg-primary text-on-primary"
                  : "border-field-line hover:bg-sunken",
              )}
            >
              <input
                type="radio"
                name={`${id}-theme`}
                value={option}
                checked={pref === option}
                onChange={() => change(option)}
                className="sr-only"
              />
              <Icon aria-hidden className="size-4" />
              {t.theme.options[option]}
            </label>
          );
        })}
      </div>
      <p id={`${id}-hint`} className="text-sm text-soft">
        {t.theme.hint}
      </p>
    </fieldset>
  );
}
