// Zapis w przeglądarce. Wszystko (ustawienia, klasówki, prezentacje, research) leży w localStorage
// tej przeglądarki. Nic nie idzie na żaden serwer poza zapytaniami do OpenAI.
//
// Klucz API leży osobno: domyślnie w sessionStorage (znika po zamknięciu karty), a w localStorage
// tylko wtedy, gdy nauczyciel zaznaczy „Zapamiętaj na tym urządzeniu”.

const DEFAULT_SETTINGS = {
  model: CONFIG.defaultModel,
  customModel: "",
  subject: "",
  level: "",
  style: "przystepny",
  notes: "",
  gradeScale: clone(DEFAULT_GRADE_SCALE),
  textSize: "100",
  lineHeight: "normal",
  theme: "system",
  reduceMotion: false,
  hideKeyByDefault: false,
  introDismissed: false,
  // Wygląd materiałów: motyw prezentacji i styl arkusza na start, własne motywy nauczyciela.
  slideTheme: "szalwia",
  sheetStyle: "klasyczny",
  ownThemes: [],
};

function freshState() {
  return {
    v: 1,
    settings: clone(DEFAULT_SETTINGS),
    exams: [],
    presentations: [],
    research: [],
    usage: { total: 0, byDay: {} },
    last: null,
  };
}

/** Wczytuje dane z dowolnego źródła (localStorage, kopia z pliku) i uzupełnia braki. */
function reviveState(raw) {
  const s = freshState();
  if (!raw || typeof raw !== "object") return s;
  s.settings = { ...s.settings, ...(raw.settings && typeof raw.settings === "object" ? raw.settings : {}) };
  if (!Array.isArray(s.settings.gradeScale) || scaleProblems(s.settings.gradeScale).length) {
    s.settings.gradeScale = clone(DEFAULT_GRADE_SCALE);
  }
  s.settings.ownThemes = reviveOwnThemes(s.settings.ownThemes);
  const own = s.settings.ownThemes.map((o) => o.id);
  if (!THEMES.some((t) => t.id === s.settings.slideTheme) && !own.includes(s.settings.slideTheme)) s.settings.slideTheme = DEFAULT_THEME.id;
  s.settings.sheetStyle = (findSheetStyle(s.settings.sheetStyle) || DEFAULT_SHEET_STYLE).id;
  for (const k of ["exams", "presentations", "research"]) {
    s[k] = Array.isArray(raw[k]) ? raw[k].filter((d) => d && typeof d === "object" && typeof d.id === "string") : [];
  }
  if (raw.usage && typeof raw.usage === "object") {
    s.usage.total = Number(raw.usage.total) || 0;
    s.usage.byDay = raw.usage.byDay && typeof raw.usage.byDay === "object" ? raw.usage.byDay : {};
  }
  s.last = raw.last && typeof raw.last === "object" ? raw.last : null;
  // Praca przerwana zamknięciem strony: karty „w trakcie” stają się „przerwane”.
  for (const doc of [...s.exams, ...s.presentations]) {
    for (const item of doc.tasks || doc.slides || []) {
      if (item.status === "loading" || item.status === "waiting") item.status = "stopped";
    }
  }
  for (const r of s.research) if (r.status === "loading") r.status = r.paragraphs?.length ? "ready" : "stopped";
  return s;
}

function loadState() {
  try {
    return reviveState(JSON.parse(localStorage.getItem(CONFIG.storageKey) || "null"));
  } catch {
    return freshState();
  }
}

let state = loadState();
let saveTimer = null;
let saveFailed = false;

/** Zapis z małym opóźnieniem, żeby nie zapisywać przy każdej literze. */
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 500);
}

function flush() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(state));
    saveFailed = false;
    setSaveStatus(`Zapisano o ${timeHHMM()}`);
  } catch {
    saveFailed = true;
    setSaveStatus("Nie udało się zapisać: pamięć przeglądarki jest pełna albo zablokowana.", true);
  }
}

function setSaveStatus(text, error = false) {
  const el = $("#save-status");
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("is-error", error);
}

window.addEventListener("pagehide", () => saveTimer && flush());

const keyStore = {
  get() {
    try {
      return sessionStorage.getItem(CONFIG.keyStorageKey) || localStorage.getItem(CONFIG.keyStorageKey) || "";
    } catch {
      return "";
    }
  },
  set(key, remember) {
    sessionStorage.setItem(CONFIG.keyStorageKey, key);
    if (remember) localStorage.setItem(CONFIG.keyStorageKey, key);
    else localStorage.removeItem(CONFIG.keyStorageKey);
  },
  remembered() {
    try {
      return !!localStorage.getItem(CONFIG.keyStorageKey);
    } catch {
      return false;
    }
  },
  clear() {
    sessionStorage.removeItem(CONFIG.keyStorageKey);
    localStorage.removeItem(CONFIG.keyStorageKey);
  },
};

/** Tryb pracy: z kluczem rozmawiamy z OpenAI, bez klucza działa udawane AI (tryb próbny). */
const aiMode = () => (keyStore.get() ? "openai" : "demo");

function currentModel() {
  const s = state.settings;
  if (s.model === "inny" && s.customModel.trim()) {
    return { id: s.customModel.trim(), label: "Własny", inUSD: 0, outUSD: 0, effort: null, custom: true };
  }
  return CONFIG.models.find((m) => m.id === s.model) || CONFIG.models[0];
}

/** Liczy koszt jednego wywołania z liczby tokenów i dopisuje go do statystyk. */
function trackUsage(model, usage, extraUSD = 0) {
  if (!usage) return 0;
  const cost =
    ((usage.input_tokens || 0) * model.inUSD + (usage.output_tokens || 0) * model.outUSD) / 1e6 + extraUSD;
  state.usage.total += cost;
  const day = todayKey();
  state.usage.byDay[day] = (state.usage.byDay[day] || 0) + cost;
  save();
  return cost;
}

/** Wygląd z ustawień: rozmiar tekstu, interlinia, motyw, ruch. Atrybuty na <html>, style w CSS. */
function applyLook() {
  const s = state.settings;
  const root = document.documentElement;
  root.dataset.size = s.textSize;
  root.dataset.lh = s.lineHeight;
  root.dataset.theme = s.theme;
  root.dataset.motion = s.reduceMotion ? "reduce" : "auto";
}

/** Zapamiętuje, gdzie nauczyciel skończył, żeby po przerwie mógł wrócić jednym kliknięciem. */
function rememberSpot(route, label, spot) {
  state.last = { route, label, spot, at: Date.now() };
  save();
}
