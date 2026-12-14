// Prezentacje: opis → konspekt (AI proponuje, nauczyciel poprawia) → slajdy (decyzja przy każdym)
// → pokaz i wydruk (tylko zaakceptowane i poprawione slajdy).

function newPresentation() {
  const s = state.settings;
  return {
    id: uid(),
    title: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    step: "opis",
    form: { subject: s.subject, level: s.level, topic: "", count: "6", goal: "", hints: "", source: "" },
    outline: [],
    slides: [],
    // Pusty motyw: ten z Ustawień. Wybór przy prezentacji zostaje tylko przy niej.
    theme: "",
    printColor: "theme",
    cost: 0,
  };
}

const presTitle = (p) => p.title || p.form.topic || "Prezentacja";

const presSteps = (p) => [
  { id: "opis", label: "Opisz", enabled: true },
  { id: "konspekt", label: "Konspekt", enabled: p.outline.length > 0 },
  { id: "slajdy", label: "Slajdy", enabled: p.slides.length > 0 },
  { id: "pokaz", label: "Pokaz i wydruk", enabled: p.slides.some(isKept) },
];

function normalizeSlide(v, item) {
  return {
    title: String(v.title || item.title).trim(),
    bullets: (Array.isArray(v.bullets) ? v.bullets : []).map((b) => String(b).trim()).filter(Boolean).slice(0, 8),
    notes: String(v.notes || "").trim(),
    check_note: v.check_note ? String(v.check_note).trim() : null,
  };
}

function viewPresentation(id) {
  const p = state.presentations.find((x) => x.id === id);
  if (!p) return viewNotFound("Nie ma takiej prezentacji. Mogła zostać usunięta.");
  const firstOpen = p.slides.findIndex((s) => s.status === "ready" && s.decision === "proposal");
  rememberSpot(`#/prezentacje/${p.id}`, `Prezentacja „${p.title || p.form.topic || "bez tytułu"}”`, p.step === "slajdy" && firstOpen >= 0 ? `slajd ${firstOpen + 1} z ${p.slides.length} czeka na decyzję` : `etap: ${presSteps(p).find((s) => s.id === p.step)?.label}`);
  document.title = `${p.title || "Nowa prezentacja"} · Nauczyciel Plus`;
  const goStep = (s) => {
    p.step = s;
    ui.focus = "page-title";
    touch(p);
    rerender();
  };
  let body;
  if (p.step === "konspekt") body = presOutlineView(p);
  else if (p.step === "slajdy") body = presSlidesView(p);
  else if (p.step === "pokaz") body = presShowView(p);
  else body = presFormView(p);
  return h(
    "div",
    { class: "page" },
    pageHeader(p.title || "Nowa prezentacja", "Najpierw konspekt, potem slajdy. Każdy slajd zatwierdzasz sam."),
    stepsNav(presSteps(p), p.step, goStep),
    errorNotice(p.id),
    runProgress(p.id, "prezentację"),
    body,
  );
}

function presFormView(p) {
  const f = p.form;
  const errs = ui.formErrors[p.id] || {};
  return h(
    "form",
    {
      class: "form",
      novalidate: true,
      onSubmit: (e) => {
        e.preventDefault();
        submitPresForm(p);
      },
    },
    h("h2", null, "1. Opisz prezentację"),
    h(
      "div",
      { class: "grid-2" },
      field("Przedmiot", bindInput(f, "subject", { "data-fk": "subject" }), { required: true, error: errs.subject }),
      field("Klasa / poziom", bindInput(f, "level", { "data-fk": "level", placeholder: "np. klasa 7 SP" }), { required: true, error: errs.level }),
    ),
    field("Temat lekcji", bindInput(f, "topic", { "data-fk": "topic", placeholder: "np. Fotosynteza" }), { required: true, error: errs.topic }),
    field("Liczba slajdów", bindInput(f, "count", { type: "number", min: "3", max: "15", inputmode: "numeric", "data-fk": "count" }), { required: true, error: errs.count, hint: "Od 3 do 15." }),
    field("Cel lekcji", bindTextarea(f, "goal", { "data-fk": "goal", rows: 2 }), { optional: true, hint: "Co uczniowie mają umieć po lekcji? To pomaga AI dobrać treść." }),
    h(
      "details",
      { class: "disclosure", "data-fk": `more-${p.id}` },
      h("summary", null, "Więcej opcji: wskazówki, materiał źródłowy"),
      field("Dodatkowe wskazówki dla AI", bindTextarea(f, "hints", { "data-fk": "hints" }), { optional: true }),
      field("Materiał źródłowy", bindTextarea(f, "source", { "data-fk": "source", rows: 5 }), { optional: true, hint: "Wklej fragment podręcznika lub notatki." }),
    ),
    promptDetails(`prompt-${p.id}`, () => promptPreview(PRES_RULES, outlinePrompt(p))),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "submit", class: "btn btn-primary", "data-fk": "outline-submit", disabled: !!ui.runs[p.id] }, "Zaproponuj konspekt"),
      h("span", { class: "muted" }, costHint(1)),
    ),
  );
}

async function submitPresForm(p) {
  const f = p.form;
  const errs = {};
  if (!String(f.subject).trim()) errs.subject = "Wpisz przedmiot.";
  if (!String(f.level).trim()) errs.level = "Wpisz klasę lub poziom.";
  if (!String(f.topic).trim()) errs.topic = "Wpisz temat lekcji.";
  const n = Number(f.count);
  if (!Number.isInteger(n) || n < 3 || n > 15) errs.count = "Liczba slajdów musi być od 3 do 15.";
  if (!showFormErrors(p.id, errs, ["subject", "level", "topic", "count"])) return;
  f.count = String(n);
  const pii = piiWarnings([f.topic, f.goal, f.hints, f.source].join("\n"));
  if (pii.length && !(await confirmDialog("Wysłać tekst, w którym mogą być dane osobowe?", "Wyślij mimo to", { detail: `W tekście jest chyba: ${pii.join(", ")}.` }))) return;
  const ctrl = new AbortController();
  const run = (ui.runs[p.id] = { ctrl, done: 0, total: 0, label: "AI układa konspekt…", startedAt: Date.now() });
  delete ui.errors[p.id];
  rerender();
  announce("AI układa konspekt.");
  try {
    const { value, cost } = await ai.outline({ ...p, form: { ...f, count: n } }, ctrl.signal, (s) => {
      run.status = s;
      requestRender();
    });
    p.cost += cost;
    if (!p.title) p.title = String(value.title || f.topic).trim();
    p.outline = (value.items || []).map((it) => ({ id: uid(), title: String(it.title || "").trim(), goal: String(it.goal || "").trim() }));
    p.step = "konspekt";
    ui.focus = "outline-heading";
    announce(`Konspekt gotowy: ${p.outline.length} punktów. Zmień, co chcesz.`);
  } catch (e) {
    if (!isAbort(e)) setDocError(p.id, e);
  } finally {
    delete ui.runs[p.id];
    touch(p);
    rerender();
  }
}

function presOutlineView(p) {
  const busy = !!ui.runs[p.id];
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= p.outline.length) return;
    [p.outline[i], p.outline[j]] = [p.outline[j], p.outline[i]];
    ui.focus = `ol-title-${p.outline[j].id}`;
    announce(`Punkt przeniesiony na pozycję ${j + 1} z ${p.outline.length}.`);
    touch(p);
    rerender();
  };
  return h(
    "section",
    { class: "stack", "aria-labelledby": "outline-heading" },
    h("h2", { id: "outline-heading", tabindex: "-1", "data-fk": "outline-heading" }, "2. Konspekt"),
    notice("ai", "To propozycja AI", "Każdy punkt to jeden slajd. Zmień tytuły i cele, kolejność, usuń albo dodaj punkty. Slajdy powstaną według tego konspektu."),
    h(
      "ol",
      { class: "plan-list" },
      p.outline.map((o, i) =>
        h(
          "li",
          { class: "plan-row" },
          h("p", { class: "plan-no" }, `Slajd ${i + 1}`),
          h("div", { class: "plan-fields plan-fields-2" }, field("Tytuł", bindInput(o, "title", { "data-fk": `ol-title-${o.id}` })), field("Cel slajdu", bindInput(o, "goal", { "data-fk": `ol-goal-${o.id}` }))),
          h(
            "div",
            { class: "actions" },
            i > 0 ? btn("W górę", () => move(i, -1), { kind: "small", fk: `ol-up-${o.id}`, icon: "↑", "aria-label": `Przenieś punkt ${i + 1} w górę` }) : null,
            i < p.outline.length - 1 ? btn("W dół", () => move(i, 1), { kind: "small", fk: `ol-down-${o.id}`, icon: "↓", "aria-label": `Przenieś punkt ${i + 1} w dół` }) : null,
            btn(
              "Usuń",
              () => {
                p.outline.splice(i, 1);
                ui.focus = "ol-add";
                touch(p);
                rerender();
              },
              { kind: "small-danger", fk: `ol-del-${o.id}`, "aria-label": `Usuń punkt ${i + 1}` },
            ),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      btn(
        "Dodaj punkt",
        () => {
          p.outline.push({ id: uid(), title: "", goal: "" });
          ui.focus = `ol-title-${p.outline.at(-1).id}`;
          touch(p);
          rerender();
        },
        { fk: "ol-add", icon: "+" },
      ),
    ),
    h(
      "div",
      { class: "actions actions-main" },
      btn(`Zatwierdź konspekt i przygotuj slajdy (${p.outline.length})`, () => writeSlides(p), { kind: "primary", fk: "write-slides", disabled: busy || !p.outline.length }),
      h("span", { class: "muted" }, costHint(p.outline.filter((o) => !p.slides.some((s) => s.outlineId === o.id && s.status === "ready")).length)),
    ),
  );
}

async function writeSlides(p, only) {
  const empty = p.outline.find((o) => !o.title.trim());
  if (empty) {
    setDocError(p.id, new AppError(`Punkt ${p.outline.indexOf(empty) + 1} nie ma tytułu.`));
    ui.focus = `ol-title-${empty.id}`;
    rerender();
    return;
  }
  const orphan = p.slides.filter((s) => !p.outline.some((o) => o.id === s.outlineId));
  if (orphan.some(isKept) && !(await confirmDialog(`Usunąć ${orphan.length} ${plural(orphan.length, "slajd", "slajdy", "slajdów")} spoza konspektu?`, "Usuń i pisz dalej"))) return;
  p.slides = p.outline.map(
    (o) => p.slides.find((s) => s.outlineId === o.id) || { id: uid(), outlineId: o.id, status: "waiting", draft: null, original: null, decision: "proposal", undo: null, noteDismissed: false, error: null },
  );
  const todo = only || p.slides.filter((s) => s.status !== "ready");
  p.step = "slajdy";
  ui.focus = "page-title";
  touch(p);
  if (!todo.length) return rerender();
  const ctrl = new AbortController();
  const run = (ui.runs[p.id] = { ctrl, done: 0, total: todo.length, label: "AI pisze slajdy…", startedAt: Date.now() });
  delete ui.errors[p.id];
  for (const s of todo) s.status = "waiting";
  rerender();
  announce(`AI pisze ${todo.length} ${plural(todo.length, "slajd", "slajdy", "slajdów")}.`);
  let fatal = null;
  await pool(todo, CONFIG.concurrency, async (slide) => {
    if (ctrl.signal.aborted) {
      slide.status = "stopped";
      return;
    }
    const index = p.outline.findIndex((o) => o.id === slide.outlineId);
    const item = p.outline[index];
    slide.status = "loading";
    run.label = `Piszę slajd ${index + 1}: ${item.title}`;
    requestRender();
    try {
      const { value, cost } = await ai.slide(p, item, index, ctrl.signal, (s) => {
        run.status = s;
        requestRender();
      });
      p.cost += cost;
      const draft = normalizeSlide(value, item);
      Object.assign(slide, { draft, original: clone(draft), status: "ready", decision: "proposal", undo: null, noteDismissed: false });
    } catch (e) {
      if (isAbort(e)) slide.status = "stopped";
      else {
        slide.status = "error";
        slide.error = e.message;
        if (e.fatal && !fatal) {
          fatal = e;
          ctrl.abort();
        }
      }
    }
    run.done++;
    save();
    requestRender();
  });
  delete ui.runs[p.id];
  for (const s of p.slides) if (s.status === "waiting" || s.status === "loading") s.status = "stopped";
  if (fatal) setDocError(p.id, fatal);
  else announce(`Slajdy gotowe: ${todo.filter((s) => s.status === "ready").length} z ${todo.length}. Przejrzyj je.`);
  touch(p);
  rerender();
}

/**
 * Slajd z treścią 16:9 w motywie prezentacji. Ten sam w podglądzie, pokazie i wydruku.
 * Rozmiary liczone od szerokości slajdu (cqi), więc proporcje są wszędzie te same.
 */
function slideView(draft, { theme = defaultTheme(), footer, number } = {}) {
  return h(
    "div",
    { class: `slide deco-${theme.deco}`, style: themeVars(theme), "data-theme": theme.id },
    h(
      "div",
      { class: "slide-in" },
      h("p", { class: "slide-title" }, draft.title || "(bez tytułu)"),
      theme.deco === "side" ? h("span", { class: "slide-mark", "aria-hidden": "true" }) : null,
      draft.bullets?.length ? h("ul", { class: "slide-bullets" }, draft.bullets.map((b) => h("li", null, b))) : null,
    ),
    footer ? h("p", { class: "slide-foot" }, h("span", null, footer), number ? h("span", null, String(number)) : null) : null,
  );
}

/** Slajd tytułowy: powstaje z opisu prezentacji (tytuł, przedmiot, klasa), nie z AI. */
function coverView(p, { theme = themeFor(p) } = {}) {
  const sub = [p.form.subject, p.form.level].map((x) => String(x || "").trim()).filter(Boolean).join(" · ");
  return h(
    "div",
    { class: `slide slide-cover deco-${theme.deco}`, style: themeVars(theme), "data-theme": theme.id },
    h(
      "div",
      { class: "slide-in" },
      h("p", { class: "cover-title" }, presTitle(p)),
      theme.deco !== "stripe" ? h("span", { class: "cover-mark", "aria-hidden": "true" }) : null,
      sub ? h("p", { class: "cover-sub" }, sub) : null,
    ),
  );
}

/** Wszystkie slajdy pokazu i wydruku: tytułowy, potem zaakceptowane i poprawione. */
function deckViews(p, theme = themeFor(p)) {
  const kept = p.slides.filter(isKept);
  return [coverView(p, { theme }), ...kept.map((s, i) => slideView(s.draft, { theme, footer: presTitle(p), number: i + 2 }))];
}

/** Wybór motywu przy prezentacji, schowany pod „Wygląd slajdów”, żeby nie zasłaniał pracy. */
function presThemePanel(p) {
  const t = themeFor(p);
  return h(
    "details",
    { class: "disclosure", "data-fk": `pres-look-${p.id}` },
    h("summary", null, `Wygląd slajdów: ${t.name}`),
    themePicker({
      legend: "Motyw tej prezentacji",
      value: t.id,
      fk: "pres-theme",
      note: "Motyw zmienia tylko kolory, krój pisma i ozdobę. Treść zostaje ta sama. Motyw dla nowych prezentacji ustawisz w Ustawieniach.",
      onPick: (id) => {
        p.theme = id;
        touch(p);
        announce(`Motyw prezentacji: ${findTheme(id)?.name}.`);
        rerender();
      },
    }),
  );
}

function presSlidesView(p) {
  const busy = !!ui.runs[p.id];
  const n = p.slides.length;
  const reviewed = p.slides.filter(isReviewed).length;
  const open = p.slides.filter((s) => s.status === "ready" && s.decision === "proposal").length;
  const kept = p.slides.filter(isKept).length;
  const unfinished = p.slides.filter((s) => s.status === "stopped" || s.status === "error");
  const onChange = (msg) => {
    touch(p);
    announce(`${msg} ${p.slides.filter((s) => s.status === "ready" && s.decision === "proposal").length} do przejrzenia.`);
    rerender();
  };
  return h(
    "div",
    { class: "stack" },
    h(
      "div",
      { class: "review-bar" },
      h("p", { class: "counter" }, `${n} ${plural(n, "slajd", "slajdy", "slajdów")} · ${reviewed} ${plural(reviewed, "przejrzany", "przejrzane", "przejrzanych")} · `, h("strong", null, `${open} do decyzji`)),
      btn(
        "Dalej: pokaz i wydruk",
        () => {
          p.step = "pokaz";
          ui.focus = "page-title";
          touch(p);
          rerender();
        },
        { kind: open === 0 && kept ? "primary" : "secondary", fk: "to-show", disabled: !kept },
      ),
    ),
    presThemePanel(p),
    unfinished.length && !busy ? notice("warn", `${unfinished.length} ${plural(unfinished.length, "slajd nie został napisany", "slajdy nie zostały napisane", "slajdów nie zostało napisanych")}.`, null, [btn("Dokończ resztę", () => writeSlides(p, unfinished), { kind: "primary", fk: "finish-rest" })]) : null,
    h(
      "section",
      { class: "cards-grid", "aria-label": "Propozycje slajdów" },
      p.slides.map((s, i) => slideCard(p, s, i, n, onChange, busy)),
    ),
  );
}

function slideCard(p, s, i, n, onChange, busy) {
  const name = `slajdu ${i + 1}`;
  const headId = `sh-${s.id}`;
  const item = p.outline.find((o) => o.id === s.outlineId) || { title: s.draft?.title || "", goal: "" };
  const head = h(
    "header",
    { class: "card-head" },
    h("h3", { id: headId, tabindex: "-1", "data-fk": headId }, `Slajd ${i + 1} z ${n}`),
    s.status === "ready" ? h("p", { class: "badges" }, h("span", { class: `badge badge-${s.decision}` }, DECISION_LABEL[s.decision])) : null,
  );
  let body;
  let footer = null;
  if (s.status === "waiting" || s.status === "loading") {
    body = h("div", { class: "skeleton", "aria-hidden": "true" }, h("p", null, s.status === "loading" ? `AI pisze slajd „${item.title}”…` : `Czeka w kolejce: „${item.title}”`), h("div", { class: "sk-line" }), h("div", { class: "sk-line short" }));
  } else if (s.status === "error" || s.status === "stopped") {
    body = h("div", null, h("p", { class: s.status === "error" ? "error-text" : "muted" }, s.status === "error" ? `Nie udało się: ${s.error}` : `Przerwane: „${item.title}”.`), btn("Napisz ten slajd", () => writeSlides(p, [s]), { fk: `retry-${s.id}`, disabled: busy, icon: "↻" }));
  } else if (ui.edit[s.id]) {
    body = slideEditor(p, s, name, onChange);
  } else {
    body = h(
      "div",
      { class: s.decision === "rejected" ? "is-collapsed" : null },
      slideView(s.draft, { theme: themeFor(p) }),
      s.decision !== "rejected" && s.draft.notes
        ? h("details", { class: "disclosure", "data-fk": `notes-${s.id}` }, h("summary", null, "Notatki dla nauczyciela"), h("p", null, s.draft.notes))
        : null,
      s.decision !== "rejected" ? checkNote(s, s.draft.check_note, "uwaga AI", onChange) : null,
    );
    const regenBusy = ui.busy?.[s.id];
    if (regenBusy) footer = h("div", { class: "decision-bar" }, h("span", { class: "decision-state" }, "AI pisze nową wersję…"), btn("Przerwij", () => regenBusy.abort(), { kind: "danger", fk: `regen-stop-${s.id}` }));
    else if (ui.regen[s.id]) footer = regenPanel(s, { onSubmit: (reason) => regenerateSlide(p, s, reason), onCancel: () => rerender(), reasons: ["za dużo tekstu", "za mało konkretów", "błąd merytoryczny", "za trudne dla klasy", "inny przykład"] });
    else
      footer = decisionBar(s, {
        name,
        onChange,
        canRegen: !busy,
        onEdit: () => {
          ui.edit[s.id] = { title: s.draft.title, bullets: s.draft.bullets.join("\n"), notes: s.draft.notes };
          ui.focus = `sed-title-${s.id}`;
          rerender();
        },
        onRegen: () => {
          ui.regen[s.id] = { reasons: new Set(), text: "" };
          ui.focus = `rt-${s.id}`;
          rerender();
        },
      });
  }
  return h("article", { class: `card card-${s.status === "ready" ? s.decision : s.status}`, "aria-labelledby": headId }, head, body, footer);
}

function slideEditor(p, s, name, onChange) {
  const buf = ui.edit[s.id];
  return h(
    "form",
    {
      class: "editor",
      novalidate: true,
      onSubmit: (e) => {
        e.preventDefault();
        if (!buf.title.trim()) {
          buf.error = "Slajd potrzebuje tytułu.";
          ui.focus = `sed-title-${s.id}`;
          return rerender();
        }
        decide.saveEdit(s, { ...s.draft, title: buf.title.trim(), bullets: buf.bullets.split("\n").map((b) => b.trim()).filter(Boolean), notes: buf.notes.trim() });
        delete ui.edit[s.id];
        ui.focus = `edit-${s.id}`;
        onChange(`Zapisano Twoją wersję ${name}.`);
      },
    },
    field("Tytuł slajdu", h("input", { type: "text", value: buf.title, "data-fk": `sed-title-${s.id}`, onInput: (e) => (buf.title = e.target.value) }), { error: buf.error }),
    field("Punkty (jeden w wierszu)", h("textarea", { rows: 5, value: buf.bullets, "data-fk": `sed-bul-${s.id}`, onInput: (e) => (buf.bullets = e.target.value) })),
    field("Notatki dla nauczyciela", h("textarea", { rows: 3, value: buf.notes, "data-fk": `sed-notes-${s.id}`, onInput: (e) => (buf.notes = e.target.value) }), { optional: true }),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "submit", class: "btn btn-primary", "data-fk": `sed-save-${s.id}` }, "Zapisz moją wersję"),
      btn(
        "Anuluj",
        () => {
          delete ui.edit[s.id];
          ui.focus = `edit-${s.id}`;
          rerender();
        },
        { fk: `sed-cancel-${s.id}` },
      ),
    ),
  );
}

async function regenerateSlide(p, s, reason) {
  const index = p.outline.findIndex((o) => o.id === s.outlineId);
  const item = p.outline[index];
  const ctrl = new AbortController();
  ui.busy = ui.busy || {};
  ui.busy[s.id] = ctrl;
  ui.focus = `regen-stop-${s.id}`;
  rerender();
  try {
    const { value, cost } = await ai.slide(p, item, index, ctrl.signal, null, { previous: s.draft, reason });
    p.cost += cost;
    decide.replaceAI(s, normalizeSlide(value, item));
    ui.focus = `sh-${s.id}`;
    announce(`Nowa wersja slajdu ${index + 1} gotowa. Poprzednią przywrócisz przyciskiem Cofnij.`);
  } catch (e) {
    if (!isAbort(e)) setDocError(p.id, e);
    ui.focus = `regen-${s.id}`;
  } finally {
    delete ui.busy[s.id];
    touch(p);
    rerender();
  }
}

function presShowView(p) {
  const kept = p.slides.filter(isKept);
  const open = p.slides.filter((s) => s.status === "ready" && s.decision === "proposal").length;
  const deck = deckViews(p);
  const printSlides = () => {
    const t = themeFor(p);
    const pages = deckViews(p, p.printColor === "bw" ? blackAndWhite(t) : t).map((v) => h("div", { class: "print-slide" }, v));
    printNodes([h("div", { class: `print-slides${p.printColor === "bw" ? " print-bw" : ""}` }, pages)], "slides");
  };
  return h(
    "section",
    { class: "stack", "aria-labelledby": "show-heading" },
    h("h2", { id: "show-heading" }, "4. Pokaz i wydruk"),
    open ? notice("warn", `${open} ${plural(open, "slajd czeka", "slajdy czekają", "slajdów czeka")} na decyzję.`, `W pokazie i na wydruku są tylko zaakceptowane i poprawione (${kept.length}).`) : null,
    presThemePanel(p),
    h(
      "div",
      { class: "actions actions-main" },
      btn("Rozpocznij pokaz", () => startShow(p, 0), { kind: "primary", fk: "show-start", disabled: !kept.length, icon: "▶" }),
      btn("Drukuj slajdy (lub zapisz PDF)", printSlides, { fk: "print-slides", disabled: !kept.length, icon: "⎙" }),
      btn("Drukuj notatki", () => printNodes([presNotesSheet(p)], "exam"), { fk: "print-notes", disabled: !kept.length }),
    ),
    radioGroup(
      "Kolory na wydruku slajdów",
      p,
      "printColor",
      [
        ["theme", "W kolorach motywu", "jak na ekranie, np. do PDF"],
        ["bw", "Czarno na białym", "oszczędza tusz"],
      ],
      { fk: "print-color", onValue: () => touch(p) },
    ),
    h("p", { class: "hint" }, "Pokaz: strzałki ← → zmieniają slajd, Esc kończy. Pełny ekran włączysz klawiszem F11."),
    h(
      "ol",
      { class: "thumbs", "aria-label": "Slajdy w pokazie" },
      deck.map((v, i) => h("li", null, v, h("p", { class: "muted small" }, i === 0 ? "Slajd 1 · tytułowy" : `Slajd ${i + 1}`))),
    ),
  );
}

function presNotesSheet(p) {
  const kept = p.slides.filter(isKept);
  return h(
    "section",
    { class: "sheet" },
    h("h2", { class: "sheet-title" }, `Notatki: ${presTitle(p)}`),
    h(
      "ol",
      { class: "key-list" },
      kept.map((s) => h("li", null, h("p", null, h("strong", null, s.draft.title)), s.draft.notes ? h("p", null, s.draft.notes) : null)),
    ),
  );
}

/** Pokaz slajdów na całym oknie. Klawiatura: ←/→, Home/End, Esc. */
function startShow(p, index) {
  if (!p.slides.some(isKept)) return;
  const kept = deckViews(p);
  const opener = document.activeElement;
  const root = $("#overlay-root");
  let i = Math.max(0, Math.min(index, kept.length - 1));
  const stage = h("div", { class: "show-stage" });
  const counter = h("p", { class: "show-counter", "aria-live": "polite" });
  const go = (k) => {
    i = Math.max(0, Math.min(k, kept.length - 1));
    stage.replaceChildren(kept[i]);
    counter.textContent = `Slajd ${i + 1} z ${kept.length}`;
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
    opener?.focus?.();
  };
  const onKey = (e) => {
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") go(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(kept.length - 1);
    else if (e.key === "Escape") close();
    else return;
    e.preventDefault();
  };
  const overlay = h(
    "div",
    { class: "show", role: "dialog", "aria-modal": "true", "aria-label": `Pokaz: ${presTitle(p)}` },
    stage,
    h(
      "div",
      { class: "show-bar" },
      btn("Poprzedni", () => go(i - 1), { kind: "small", icon: "←" }),
      counter,
      btn("Następny", () => go(i + 1), { kind: "small", icon: "→" }),
      btn("Zakończ pokaz", close, { kind: "small", fk: "show-close" }),
    ),
  );
  root.append(overlay);
  document.addEventListener("keydown", onKey);
  go(i);
  $(".show-bar .btn:last-child", overlay).focus();
}

function viewPresList() {
  document.title = "Prezentacje · Nauczyciel Plus";
  return docListView({
    title: "Prezentacje",
    lead: "Konspekt, potem slajdy. Pokaz w przeglądarce albo PDF.",
    items: state.presentations,
    route: "prezentacje",
    newLabel: "Nowa prezentacja",
    create: () => {
      const p = newPresentation();
      state.presentations.unshift(p);
      save();
      return p.id;
    },
    describe: (p) => `${p.slides.length} ${plural(p.slides.length, "slajd", "slajdy", "slajdów")} · ${p.slides.filter(isKept).length} zaakceptowanych`,
    titleOf: (p) => p.title || p.form.topic || "Prezentacja bez tytułu",
    remove: (p) => (state.presentations = state.presentations.filter((x) => x !== p)),
  });
}
