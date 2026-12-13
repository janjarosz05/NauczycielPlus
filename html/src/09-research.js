// Research: pytanie → streszczenie pisane na bieżąco → decyzja przy każdym akapicie i każdym źródle
// → notatka (tylko zaakceptowane akapity i sprawdzone źródła), którą można przenieść do klasówki
// albo prezentacji jako materiał źródłowy.

const RESEARCH_MODES = [
  ["paste", "Streść mój tekst", "Najpewniejsze: AI pisze tylko z tego, co wkleisz."],
  ["web", "Wyszukaj w internecie", "AI znajdzie źródła i poda odnośniki. Ok. 0,01 USD za wyszukiwanie."],
  ["model", "Z wiedzy AI, bez źródeł", "Najszybsze, ale każdy fakt trzeba sprawdzić samemu."],
];

function newResearch() {
  return {
    id: uid(),
    title: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    step: "pytanie",
    form: { question: "", audience: "nauczyciel", level: state.settings.level, mode: "paste", source: "" },
    status: "idle",
    paragraphs: [],
    sources: [],
    cost: 0,
  };
}

const researchSteps = (r) => [
  { id: "pytanie", label: "Pytanie", enabled: true },
  { id: "przeglad", label: "Przejrzyj", enabled: r.paragraphs.length > 0 || r.status === "loading" },
  { id: "notatka", label: "Notatka", enabled: r.paragraphs.some(isKept) },
];

/** Usuwa z akapitu znaczniki Markdown i doklejone odnośniki; odnośniki zbiera osobno. */
function cleanParagraph(raw) {
  const links = [];
  let text = raw.replace(/\s*\(\[([^\]]*)\]\(([^)\s]+)\)\)/g, (_, t, u) => {
    links.push({ title: t, url: u });
    return "";
  });
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    links.push({ title: t, url: u });
    return t;
  });
  text = text.replace(/\*\*|__/g, "").replace(/^#+\s*/gm, "").trim();
  return { text, links };
}

/** Tekst + adnotacje url_citation → akapity z numerami źródeł i lista źródeł bez powtórzeń. */
function splitResearch(text, annotations = []) {
  const paras = [];
  const rx = /\S[\s\S]*?(?=\n\s*\n|$)/g;
  let m;
  while ((m = rx.exec(text))) paras.push({ start: m.index, end: m.index + m[0].length, raw: m[0], src: new Set() });
  const sources = [];
  const byUrl = new Map();
  const addSource = (url, title) => {
    const safe = safeUrl(url);
    if (!safe) return null;
    if (!byUrl.has(safe)) {
      byUrl.set(safe, sources.length);
      sources.push({ url: safe, title: String(title || safe).trim() || safe, checked: false });
    }
    return byUrl.get(safe);
  };
  for (const a of annotations) {
    if (a.type !== "url_citation") continue;
    const si = addSource(a.url, a.title);
    if (si === null) continue;
    const p = paras.find((x) => a.start_index >= x.start && a.start_index < x.end) || paras.at(-1);
    p?.src.add(si);
  }
  const paragraphs = paras
    .map((p) => {
      const { text: clean, links } = cleanParagraph(p.raw);
      for (const l of links) {
        const si = addSource(l.url, l.title);
        if (si !== null) p.src.add(si);
      }
      return { text: clean, sources: [...p.src] };
    })
    .filter((p) => p.text);
  return { paragraphs, sources };
}

/** W trakcie pisania pokazujemy tekst do ostatniego pełnego zdania: spokojniej niż litera po literze. */
function visibleStream(text) {
  const m = /[\s\S]*[.!?…](\s|$)/.exec(text);
  return m ? m[0] : "";
}

function viewResearch(id) {
  const r = state.research.find((x) => x.id === id);
  if (!r) return viewNotFound("Nie ma takiego researchu. Mógł zostać usunięty.");
  rememberSpot(`#/research/${r.id}`, `Research „${r.title || r.form.question || "bez tytułu"}”`, `etap: ${researchSteps(r).find((s) => s.id === r.step)?.label}`);
  document.title = `${r.title || "Nowy research"} · Nauczyciel Plus`;
  const goStep = (s) => {
    r.step = s;
    ui.focus = "page-title";
    touch(r);
    rerender();
  };
  let body;
  if (r.step === "przeglad") body = researchReviewView(r);
  else if (r.step === "notatka") body = researchNoteView(r);
  else body = researchFormView(r);
  return h(
    "div",
    { class: "page" },
    pageHeader(r.title || "Nowy research", "AI streszcza, Ty sprawdzasz źródła i wybierasz akapity."),
    stepsNav(researchSteps(r), r.step, goStep),
    errorNotice(r.id),
    body,
  );
}

function researchFormView(r) {
  const f = r.form;
  const errs = ui.formErrors[r.id] || {};
  return h(
    "form",
    {
      class: "form",
      novalidate: true,
      onSubmit: (e) => {
        e.preventDefault();
        submitResearch(r);
      },
    },
    h("h2", null, "1. O co chcesz zapytać?"),
    field("Pytanie lub temat", bindTextarea(f, "question", { "data-fk": "question", rows: 2, placeholder: "np. Jakie są najczęstsze błędne przekonania uczniów o fotosyntezie?" }), { required: true, error: errs.question }),
    radioGroup("Skąd AI ma brać informacje?", f, "mode", RESEARCH_MODES, { fk: "mode", onValue: () => rerender() }),
    f.mode === "paste"
      ? field("Tekst do streszczenia", bindTextarea(f, "source", { "data-fk": "source", rows: 8 }), {
          required: true,
          error: errs.source,
          hint: `Wklej artykuł, fragment podręcznika albo notatki (do ${Math.round(CONFIG.maxSourceChars / 1000)} tys. znaków).`,
        })
      : null,
    f.mode === "model" ? notice("warn", null, "AI pisze z pamięci i może się mylić albo podawać nieaktualne informacje. Każdy akapit oznaczymy „do weryfikacji”.") : null,
    radioGroup(
      "Dla kogo?",
      f,
      "audience",
      [
        ["nauczyciel", "Dla mnie (nauczyciela)"],
        ["uczniowie", "Dla uczniów"],
      ],
      { fk: "audience", onValue: () => rerender() },
    ),
    f.audience === "uczniowie" ? field("Klasa / poziom uczniów", bindInput(f, "level", { "data-fk": "level" }), { optional: true }) : null,
    promptDetails(`prompt-${r.id}`, () => promptPreview(RESEARCH_RULES, researchPrompt(r))),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "submit", class: "btn btn-primary", "data-fk": "research-submit", disabled: r.status === "loading" }, "Przygotuj streszczenie"),
      h("span", { class: "muted" }, aiMode() === "demo" ? "Tryb próbny: bez kosztów." : f.mode === "web" ? `${costHint(1)} + wyszukiwanie ok. 0,01 USD.` : costHint(1)),
    ),
  );
}

async function submitResearch(r) {
  const f = r.form;
  const errs = {};
  if (!f.question.trim()) errs.question = "Wpisz pytanie lub temat.";
  if (f.mode === "paste" && !f.source.trim()) errs.source = "Wklej tekst albo wybierz inne źródło informacji.";
  if (!showFormErrors(r.id, errs, ["question", "source"])) return;
  const pii = piiWarnings([f.question, f.source].join("\n"));
  if (pii.length && !(await confirmDialog("Wysłać tekst, w którym mogą być dane osobowe?", "Wyślij mimo to", { detail: `W tekście jest chyba: ${pii.join(", ")}.` }))) return;
  if (r.paragraphs.some(isKept) && !(await confirmDialog("Napisać streszczenie od nowa?", "Napisz od nowa", { detail: "Obecne akapity i źródła zostaną zastąpione." }))) return;
  if (!r.title) r.title = f.question.trim().slice(0, 80);
  await generateResearch(r);
}

async function generateResearch(r) {
  const ctrl = new AbortController();
  ui.runs[r.id] = { ctrl, done: 0, total: 0, label: r.form.mode === "web" ? "AI szuka źródeł i pisze streszczenie…" : "AI pisze streszczenie…", startedAt: Date.now() };
  ui.stream[r.id] = "";
  delete ui.errors[r.id];
  r.status = "loading";
  r.step = "przeglad";
  r.paragraphs = [];
  r.sources = [];
  ui.focus = "page-title";
  rerender();
  announce("AI pisze streszczenie. Tekst pojawia się na bieżąco.");
  let paint = 0;
  const onDelta = (d) => {
    ui.stream[r.id] += d;
    if (paint) return;
    paint = requestAnimationFrame(() => {
      paint = 0;
      const el = document.getElementById(`stream-${r.id}`);
      if (el) el.textContent = visibleStream(ui.stream[r.id]);
    });
  };
  let result = null;
  try {
    result = await ai.research(r, ctrl.signal, onDelta, (s) => {
      ui.runs[r.id].status = s;
      requestRender();
    });
    r.cost += result.cost;
    r.status = "ready";
  } catch (e) {
    if (isAbort(e)) r.status = "stopped";
    else {
      r.status = "error";
      setDocError(r.id, e);
    }
  }
  const text = result ? result.text : ui.stream[r.id];
  const { paragraphs, sources } = splitResearch(text || "", result ? result.annotations : []);
  r.paragraphs = paragraphs.map((p) => {
    const draft = { text: p.text, sources: p.sources };
    return { id: uid(), status: "ready", draft, original: clone(draft), decision: "proposal", undo: null };
  });
  r.sources = sources;
  delete ui.runs[r.id];
  delete ui.stream[r.id];
  if (r.status === "ready") announce(`Streszczenie gotowe: ${r.paragraphs.length} ${plural(r.paragraphs.length, "akapit", "akapity", "akapitów")}, ${r.sources.length} ${plural(r.sources.length, "źródło", "źródła", "źródeł")}.`);
  else if (r.status === "stopped") announce("Zatrzymano. To, co AI zdążyło napisać, zostaje.");
  touch(r);
  rerender();
}

function sourceLink(s, i) {
  const url = safeUrl(s.url);
  return url ? h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, `[${i + 1}] ${s.title}`) : h("span", null, `[${i + 1}] ${s.title}`);
}

function researchReviewView(r) {
  const run = ui.runs[r.id];
  if (run) {
    return h(
      "section",
      { class: "stack" },
      runProgress(r.id, "streszczenie"),
      h("div", { class: "stream", id: `stream-${r.id}`, "aria-busy": "true" }, visibleStream(ui.stream[r.id] || "")),
    );
  }
  const n = r.paragraphs.length;
  const open = r.paragraphs.filter((p) => p.decision === "proposal").length;
  const onChange = (msg) => {
    touch(r);
    announce(`${msg} ${r.paragraphs.filter((p) => p.decision === "proposal").length} do przejrzenia.`);
    rerender();
  };
  const fromModel = r.form.mode === "model";
  return h(
    "div",
    { class: "stack" },
    r.status === "stopped" ? notice("warn", "Streszczenie przerwane", "Poniżej jest to, co AI zdążyło napisać.", [btn("Napisz od nowa", () => generateResearch(r), { fk: "research-again" })]) : null,
    fromModel ? notice("warn", "Do weryfikacji", "AI pisało z pamięci, bez źródeł. Sprawdź każdy fakt, zanim użyjesz go na lekcji.") : null,
    h(
      "div",
      { class: "review-bar" },
      h("p", { class: "counter" }, `${n} ${plural(n, "akapit", "akapity", "akapitów")} · `, h("strong", null, `${open} do decyzji`)),
      btn(
        "Dalej: notatka",
        () => {
          r.step = "notatka";
          ui.focus = "page-title";
          touch(r);
          rerender();
        },
        { kind: open === 0 ? "primary" : "secondary", fk: "to-note", disabled: !r.paragraphs.some(isKept) },
      ),
    ),
    h(
      "div",
      { class: "two-pane" },
      h(
        "section",
        { class: "pane-main", "aria-label": "Akapity streszczenia" },
        r.paragraphs.map((p, i) => {
          const name = `akapitu ${i + 1}`;
          const headId = `ph-${p.id}`;
          let body;
          if (ui.edit[p.id]) {
            const buf = ui.edit[p.id];
            body = h(
              "form",
              {
                class: "editor",
                novalidate: true,
                onSubmit: (e) => {
                  e.preventDefault();
                  if (!buf.text.trim()) return;
                  decide.saveEdit(p, { ...p.draft, text: buf.text.trim() });
                  delete ui.edit[p.id];
                  ui.focus = `edit-${p.id}`;
                  onChange(`Zapisano Twoją wersję ${name}.`);
                },
              },
              field("Treść akapitu", h("textarea", { rows: 5, value: buf.text, "data-fk": `ped-${p.id}`, onInput: (e) => (buf.text = e.target.value) })),
              h(
                "div",
                { class: "actions" },
                h("button", { type: "submit", class: "btn btn-primary", "data-fk": `ped-save-${p.id}` }, "Zapisz moją wersję"),
                btn(
                  "Anuluj",
                  () => {
                    delete ui.edit[p.id];
                    ui.focus = `edit-${p.id}`;
                    rerender();
                  },
                  { fk: `ped-cancel-${p.id}` },
                ),
              ),
            );
          } else {
            body = h(
              "div",
              { class: p.decision === "rejected" ? "is-collapsed" : null },
              h("p", { class: "para" }, p.draft.text),
              p.draft.sources.length ? h("p", { class: "small" }, "Źródła: ", p.draft.sources.map((si) => (r.sources[si] ? [sourceLink(r.sources[si], si), " "] : null))) : null,
              fromModel && p.decision !== "rejected" ? h("p", { class: "guard guard-unverified" }, "Do weryfikacji: brak źródła.") : null,
            );
          }
          return h(
            "article",
            { class: `card card-${p.decision}`, "aria-labelledby": headId },
            h("header", { class: "card-head" }, h("h3", { id: headId, tabindex: "-1", "data-fk": headId }, `Akapit ${i + 1} z ${n}`), h("p", { class: "badges" }, h("span", { class: `badge badge-${p.decision}` }, DECISION_LABEL[p.decision]))),
            body,
            ui.edit[p.id]
              ? null
              : decisionBar(p, {
                  name,
                  onChange,
                  canRegen: false,
                  onEdit: () => {
                    ui.edit[p.id] = { text: p.draft.text };
                    ui.focus = `ped-${p.id}`;
                    rerender();
                  },
                }),
          );
        }),
      ),
      h(
        "aside",
        { class: "pane-side", "aria-labelledby": "src-heading" },
        h("h2", { id: "src-heading" }, "Źródła"),
        r.sources.length
          ? h(
              "ol",
              { class: "sources" },
              r.sources.map((s, i) =>
                h(
                  "li",
                  null,
                  sourceLink(s, i),
                  h(
                    "label",
                    { class: "switch small" },
                    h("input", {
                      type: "checkbox",
                      checked: s.checked,
                      "data-fk": `src-${i}`,
                      onChange: (e) => {
                        s.checked = e.target.checked;
                        touch(r);
                        announce(s.checked ? `Źródło ${i + 1} oznaczone jako sprawdzone.` : `Źródło ${i + 1} niesprawdzone.`);
                      },
                    }),
                    h("span", null, "Sprawdziłem/-am"),
                  ),
                ),
              ),
            )
          : h("p", { class: "muted" }, r.form.mode === "paste" ? "Źródłem jest Twój wklejony tekst." : "AI nie podało źródeł."),
        h("p", { class: "hint" }, "Do notatki trafią tylko źródła oznaczone jako sprawdzone."),
      ),
    ),
  );
}

function researchNoteText(r) {
  const kept = r.paragraphs.filter(isKept);
  const checked = r.sources.map((s, i) => ({ ...s, i })).filter((s) => s.checked);
  const lines = [r.title, "", ...kept.map((p) => p.draft.text + "\n")];
  if (checked.length) lines.push("Źródła:", ...checked.map((s) => `[${s.i + 1}] ${s.title}: ${s.url}`));
  else if (r.form.mode === "model") lines.push("Uwaga: tekst z wiedzy AI, bez źródeł.");
  return lines.join("\n");
}

function researchNoteView(r) {
  const kept = r.paragraphs.filter(isKept);
  const unchecked = r.sources.filter((s) => !s.checked).length;
  const status = h("span", { class: "muted", "aria-live": "polite" });
  const useIn = (kind) => {
    const note = researchNoteText(r);
    if (kind === "exam") {
      const e = newExam();
      e.form.topic = r.form.question.slice(0, 120);
      e.form.source = note;
      state.exams.unshift(e);
      save();
      location.hash = `#/klasowki/${e.id}`;
    } else {
      const p = newPresentation();
      p.form.topic = r.form.question.slice(0, 120);
      p.form.source = note;
      state.presentations.unshift(p);
      save();
      location.hash = `#/prezentacje/${p.id}`;
    }
  };
  return h(
    "section",
    { class: "stack", "aria-labelledby": "note-heading" },
    h("h2", { id: "note-heading" }, "3. Twoja notatka"),
    unchecked ? notice("info", null, `${unchecked} ${plural(unchecked, "źródło nie jest oznaczone", "źródła nie są oznaczone", "źródeł nie jest oznaczonych")} jako sprawdzone, więc nie ${plural(unchecked, "trafi", "trafią", "trafi")} do notatki.`) : null,
    h("div", { class: "note-paper" }, h("pre", { class: "note-text" }, researchNoteText(r))),
    h(
      "div",
      { class: "actions actions-main" },
      btn(
        "Kopiuj notatkę",
        async () => {
          status.textContent = (await copyText(researchNoteText(r))) ? "Skopiowano." : "Nie udało się skopiować.";
        },
        { kind: "primary", fk: "note-copy", disabled: !kept.length },
      ),
      btn("Drukuj", () => printNodes([h("section", { class: "sheet" }, h("pre", { class: "note-text" }, researchNoteText(r)))], "exam"), { fk: "note-print", disabled: !kept.length, icon: "⎙" }),
      btn("Użyj w nowej klasówce", () => useIn("exam"), { fk: "note-exam", disabled: !kept.length }),
      btn("Użyj w nowej prezentacji", () => useIn("pres"), { fk: "note-pres", disabled: !kept.length }),
      status,
    ),
    h("p", { class: "hint" }, "„Użyj w…” wkleja notatkę jako materiał źródłowy, na którym AI oprze zadania albo slajdy."),
  );
}

function viewResearchList() {
  document.title = "Research · Nauczyciel Plus";
  return docListView({
    title: "Research",
    lead: "Streszczenia z Twoich tekstów albo z internetu, ze źródłami do sprawdzenia.",
    items: state.research,
    route: "research",
    newLabel: "Nowy research",
    create: () => {
      const r = newResearch();
      state.research.unshift(r);
      save();
      return r.id;
    },
    describe: (r) => `${r.paragraphs.length} ${plural(r.paragraphs.length, "akapit", "akapity", "akapitów")} · ${r.sources.length} ${plural(r.sources.length, "źródło", "źródła", "źródeł")}`,
    titleOf: (r) => r.title || r.form.question || "Research bez tytułu",
    remove: (r) => (state.research = state.research.filter((x) => x !== r)),
  });
}
