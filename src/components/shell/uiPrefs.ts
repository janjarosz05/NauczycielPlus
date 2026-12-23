/**
 * Wygląd samej aplikacji na tym urządzeniu. Nie trafia do kopii zapasowej (to nie są dane nauczyciela,
 * tylko wygoda na danym ekranie). Wartość leży w localStorage jako JSON, jak reszta danych (lib/store.ts).
 */
export const UI_THEME_KEY = "np.ui.theme";

/** Ciemne biurko z białymi kartkami, jasne biurko albo noc (ciemne także panele). */
export type UiTheme = "desk" | "light" | "dark";

export const DEFAULT_UI_THEME: UiTheme = "desk";

/** Działa przed pierwszym malowaniem strony, żeby wybrany wygląd nie mignął domyślnym. */
export const UI_PREFS_SCRIPT = `(function(){var t;try{t=JSON.parse(localStorage.getItem("${UI_THEME_KEY}")||"null")}catch(e){}document.documentElement.dataset.uiTheme=t==="light"||t==="dark"?t:"${DEFAULT_UI_THEME}"})();`;
