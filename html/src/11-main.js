// Start aplikacji: adresy (#/klasowki/abc…) → widoki, nawigacja, pierwsze rysowanie.

const ROUTES = [
  [/^#\/?$/, "start", () => viewStart()],
  [/^#\/klasowki\/?$/, "klasowki", () => viewExamList()],
  [/^#\/klasowki\/(\w+)$/, "klasowki", (id) => viewExam(id)],
  [/^#\/prezentacje\/?$/, "prezentacje", () => viewPresList()],
  [/^#\/prezentacje\/(\w+)$/, "prezentacje", (id) => viewPresentation(id)],
  [/^#\/research\/?$/, "research", () => viewResearchList()],
  [/^#\/research\/(\w+)$/, "research", (id) => viewResearch(id)],
  [/^#\/ustawienia\/?$/, "ustawienia", () => viewSettings()],
  [/^#\/pomoc\/?$/, "pomoc", () => viewHelp()],
];

function route() {
  const hash = location.hash || "#/";
  for (const [rx, nav, view] of ROUTES) {
    const m = rx.exec(hash);
    if (m) {
      for (const a of $$("[data-nav]")) {
        if (a.dataset.nav === nav) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
      currentView = () => view(m[1]);
      return;
    }
  }
  currentView = () => viewNotFound();
}

window.addEventListener("hashchange", () => {
  if (!location.hash.startsWith("#/") && location.hash !== "") return;
  route();
  ui.focus = "page-title";
  window.scrollTo(0, 0);
  rerender();
});

$("#skip-link").addEventListener("click", () => {
  const t = $("#main h1") || $("#main");
  t.focus();
});

// Dostęp dla testów automatycznych (Playwright): czyste funkcje bez skutków ubocznych.
window.NP = {
  checkTask,
  expectedFromQuestion,
  keyNumber,
  gradeTable,
  parseSSE,
  mapError,
  splitResearch,
  piiWarnings,
  visibleStream,
  plural,
  // Wygląd materiałów
  THEMES,
  contrast,
  contrastProblems,
  deriveColors,
  baseOf,
  ownThemeProblems,
  proposeFix,
  reviveOwnThemes,
  normalizeHex,
  findSheetStyle,
  gridRowsFor,
};

applyLook();
route();
rerender();
setSaveStatus(saveFailed ? "" : state.last ? "Zapisano w tej przeglądarce" : "");
