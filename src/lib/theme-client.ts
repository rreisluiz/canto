// The theme in the browser (Slice 7): the same steps as THEME_SCRIPT, for
// a change made after the page loaded (Meu perfil, the header's button).
import { THEME_COLORS, THEME_COOKIE, resolveTheme, type ThemePref } from "@/lib/domain/theme";

let following: (() => void) | null = null;

/** Draws a theme now: data-theme, the status bar color; Sistema keeps following the phone. */
export function applyTheme(pref: ThemePref) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const draw = () => {
    const dark = resolveTheme(pref, query.matches) === "dark";
    const html = document.documentElement;
    if (dark) html.setAttribute("data-theme", "dark");
    else html.removeAttribute("data-theme");
    html.style.colorScheme = dark ? "dark" : "light";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? THEME_COLORS.dark : THEME_COLORS.light);
  };
  if (following) query.removeEventListener("change", following);
  following = pref === "sistema" ? draw : null;
  if (following) query.addEventListener("change", following);
  draw();
}

/** Remembers the theme on this device for a year (the first script reads it). */
export function setThemeCookie(pref: ThemePref) {
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=31536000; samesite=lax`;
}

/** This device's theme cookie, or null when there is none. */
export function readThemeCookie(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`));
  return match ? match[1] : null;
}
