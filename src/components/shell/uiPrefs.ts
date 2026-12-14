/**
 * Ustawienia wyglądu samej aplikacji na tym urządzeniu: jasny/ciemny i szeroki/wąski przewodnik.
 * Nie trafiają do kopii zapasowej (to nie są dane nauczyciela, tylko wygoda na danym ekranie).
 * Wartości leżą w localStorage jako JSON, tak jak reszta danych aplikacji (lib/store.ts).
 */
export const UI_THEME_KEY = "np.ui.theme";
export const UI_GUIDE_KEY = "np.ui.guide";

export type UiTheme = "system" | "light" | "dark";
export type UiGuide = "auto" | "full" | "mini";

/** Działa przed pierwszym malowaniem strony, żeby ciemny motyw nie mignął jasnym. */
export const UI_PREFS_SCRIPT = `(function(){try{var d=document.documentElement,r=function(k){return JSON.parse(localStorage.getItem(k)||"null")},t=r("${UI_THEME_KEY}"),g=r("${UI_GUIDE_KEY}");d.dataset.uiTheme=t==="dark"||t==="light"?t:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");if(g==="full"||g==="mini")d.dataset.guide=g;}catch(e){}})();`;
