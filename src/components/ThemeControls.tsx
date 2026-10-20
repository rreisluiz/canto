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

/** The header's button: Claro → Escuro → Sistema, its icon showing the current one. */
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
      className="inline-flex size-11 items-center justify-center rounded-[8px] hover:bg-on-chrome/10 focus-visible:outline-2 focus-visible:outline-brass"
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
      <div className="grid grid-cols-3 gap-1 rounded-[8px] bg-paper-sunk p-1">
        {THEME_PREFS.map((option) => {
          const Icon = icons[option];
          return (
            <label
              key={option}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] text-sm font-medium transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-brass",
                pref === option ? "bg-paper text-ink" : "text-stone hover:text-ink",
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
      <p id={`${id}-hint`} className="text-sm leading-5 text-stone">
        {t.theme.hint}
      </p>
    </fieldset>
  );
}
