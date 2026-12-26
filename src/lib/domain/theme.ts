// The theme (Slice 7): Claro · Escuro · Sistema, saved on the person and in
// a cookie, so the first paint is already right.

export type ThemePref = "claro" | "escuro" | "sistema";

export const THEME_PREFS: readonly ThemePref[] = ["claro", "escuro", "sistema"];

/** The cookie the root layout's first script reads (no flash of the wrong theme). */
export const THEME_COOKIE = "tema";

/** A stored or cookie value as a preference; anything else is Claro (the default at launch). */
export function parseTheme(value: unknown): ThemePref {
  return THEME_PREFS.find((pref) => pref === value) ?? "claro";
}

/** The theme to draw: Escuro is dark, Claro light, Sistema follows the phone or computer. */
export function resolveTheme(pref: ThemePref, systemPrefersDark: boolean): "light" | "dark" {
  if (pref === "sistema") return systemPrefersDark ? "dark" : "light";
  return pref === "escuro" ? "dark" : "light";
}

/** The status bar color (`theme-color`) of each theme: the menu's petróleo-noite. */
export const THEME_COLORS = { light: "#062E31", dark: "#041B1D" } as const;

/**
 * The first script of every page (root layout, before anything paints):
 * the cookie's theme (no cookie: Sistema on the pages without login,
 * Claro elsewhere), `data-theme="dark"` on <html> when dark, the status
 * bar color, and with Sistema it follows the phone when it changes. Plain
 * JavaScript, so it runs before React. Kept short and without outside
 * input: it only reads its own cookie. It also marks a page shown inside
 * "Consultar ao lado" (`data-embed`), so its menus never flash.
 */
export const THEME_SCRIPT = `(function(){try{var d=document,r=d.documentElement;if(self!==top)r.setAttribute("data-embed","");var m=d.cookie.match(/(?:^|; )${THEME_COOKIE}=([^;]*)/),p=m?m[1]:(["/entrar","/agenda","/epopeia","/canto-diario","/r/","/sem-acesso"].some(function(x){return location.pathname.indexOf(x)===0})?"sistema":"claro"),q=window.matchMedia("(prefers-color-scheme: dark)");function a(){var k=p==="escuro"||(p==="sistema"&&q.matches);if(k)r.setAttribute("data-theme","dark");else r.removeAttribute("data-theme");r.style.colorScheme=k?"dark":"light";var t=d.querySelector('meta[name="theme-color"]');if(t)t.setAttribute("content",k?"${THEME_COLORS.dark}":"${THEME_COLORS.light}")}a();if(p==="sistema"&&q.addEventListener)q.addEventListener("change",a);d.addEventListener("DOMContentLoaded",a)}catch(e){}})();`;

/** The next one when the header's button is pressed: Claro → Escuro → Sistema → Claro. */
export function nextTheme(pref: ThemePref): ThemePref {
  return THEME_PREFS[(THEME_PREFS.indexOf(pref) + 1) % THEME_PREFS.length];
}
