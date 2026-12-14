// Klasówki: opis → plan (AI proponuje, nauczyciel poprawia) → zadania (karta po karcie: decyzja
// nauczyciela) → wydruk (tylko zaakceptowane i poprawione).

function newExam() {
  const s = state.settings;
  return {
    id: uid(),
    title: "",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    step: "opis",
    form: {
      subject: s.subject,
      level: s.level,
      topic: "",
      requirement: "",
      count: "6",
      types: ["zamkniete", "prawda-falsz", "otwarte"],
      difficulty: "mieszana",
      minutes: "",
      goals: "",
      hints: "",
      source: "",
    },
    plan: [],
    tasks: [],
    hideKey: !!s.hideKeyByDefault,
    // Pusty styl: ten z Ustawień. Wybór przy klasówce zostaje tylko przy niej.
    print: { style: "", group: "", withScale: true },
    cost: 0,
  };
}

function touch(doc) {
  doc.updatedAt = Date.now();
  save();
}

const clampPoints = (p) => Math.min(20, Math.max(1, Math.round(Number(p) || 1)));

/** Odpowiedź AI → zadanie w kształcie, którego oczekuje reszta aplikacji. Typ i punkty bierze z planu nauczyciela. */
function normalizeTask(v, slot) {
  const type = slot.type;
  let options = null;
  if (type === "zamkniete") {
    options = (Array.isArray(v.options) ? v.options : []).map((o) => String(o)).slice(0, 6);
    while (options.length < 2) options.push("");
  }
  return {
    type,
    content: String(v.content || "").trim(),
    options,
    answer: String(v.answer || "").trim(),
    solution: String(v.solution || "").trim(),
    points: slot.points,
    skill: String(v.skill || slot.skill || "").trim(),
    check_note: v.check_note ? String(v.check_note).trim() : null,
  };
}

const examSteps = (exam) => [
  { id: "opis", label: "Opisz", enabled: true },
  { id: "plan", label: "Plan", enabled: exam.plan.length > 0 },
  { id: "przeglad", label: "Przejrzyj", enabled: exam.tasks.length > 0 },
  { id: "wydruk", label: "Wydrukuj", enabled: exam.tasks.some(isKept) },
];

function examCounts(exam) {
  const ready = exam.tasks.filter((t) => t.status === "ready");
  const reviewed = ready.filter(isReviewed).length;
  const kept = exam.tasks.filter(isKept);
  return { ready: ready.length, reviewed, open: ready.length - reviewed, kept: kept.length, points: kept.reduce((s, t) => s + (Number(t.draft.points) || 0), 0) };
}

// ---------------------------------------------------------------------------------------------
// Widok

function viewExam(id) {
  const exam = state.exams.find((e) => e.id === id);
  if (!exam) return viewNotFound("Nie ma takiej klasówki. Mogła zostać usunięta.");
  const c = examCounts(exam);
  const stepLabel = examSteps(exam).find((s) => s.id === exam.step)?.label || "";
  const firstOpen = exam.tasks.findIndex((t) => t.status === "ready" && t.decision === "proposal");
  rememberSpot(`#/klasowki/${exam.id}`, `Klasówka „${exam.title || exam.form.topic || "bez tytułu"}”`, exam.step === "przeglad" && firstOpen >= 0 ? `zadanie ${firstOpen + 1} z ${exam.tasks.length} czeka na decyzję` : `etap: ${stepLabel}`);
  document.title = `${exam.title || "Nowa klasówka"} · Nauczyciel Plus`;
  const goStep = (s) => {
    exam.step = s;
    ui.focus = "page-title";
    touch(exam);
    rerender();
  };
  let body;
  if (exam.step === "plan") body = examPlanView(exam);
  else if (exam.step === "przeglad") body = examReviewView(exam, c);
  else if (exam.step === "wydruk") body = examPrintView(exam, c);
  else body = examFormView(exam);
  return h(
    "div",
    { class: "page" },
    pageHeader(exam.title || "Nowa klasówka", "AI przygotowuje szkic. Ty decydujesz, co trafi do uczniów."),
    stepsNav(examSteps(exam), exam.step, goStep),
    errorNotice(exam.id),
    runProgress(exam.id, "klasówkę"),
    body,
  );
}

function examFormView(exam) {
  const f = exam.form;
  const errs = ui.formErrors[exam.id] || {};
  const busy = !!ui.runs[exam.id];
  const typeBoxes = h(
    "fieldset",
    { class: `choice-group${errs.types ? " has-error" : ""}`, "aria-describedby": errs.types ? "types-err" : null },
    h("legend", null, "Typy zadań", h("span", { class: "req", "aria-hidden": "true" }, " *")),
    errs.types ? h("p", { class: "error-text", id: "types-err" }, h("span", { "aria-hidden": "true" }, "⚠ "), errs.types) : null,
    h(
      "div",
      { class: "choices" },
      Object.entries(TASK_TYPES).map(([k, t], i) =>
        h(
          "label",
          { class: "choice" },
          h("input", {
            type: "checkbox",
            value: k,
            checked: f.types.includes(k),
            "data-fk": i === 0 ? "types" : `type-${k}`,
            onChange: (e) => {
              f.types = e.target.checked ? [...new Set([...f.types, k])] : f.types.filter((x) => x !== k);
              save();
            },
          }),
          h("span", null, t.label),
        ),
      ),
    ),
  );
  return h(
    "form",
    {
      class: "form",
      novalidate: true,
      onSubmit: (e) => {
        e.preventDefault();
        submitExamForm(exam);
      },
    },
    h("h2", null, "1. Opisz klasówkę"),
    field("Tytuł klasówki", bindInput(exam, "title", { "data-fk": "title", placeholder: "np. Ułamki zwykłe: sprawdzian" }), {
      optional: true,
      hint: "Gdy zostawisz puste, AI zaproponuje tytuł.",
    }),
    h(
      "div",
      { class: "grid-2" },
      field("Przedmiot", bindInput(f, "subject", { "data-fk": "subject", autocomplete: "off" }), { required: true, error: errs.subject }),
      field("Klasa / poziom", bindInput(f, "level", { "data-fk": "level", placeholder: "np. klasa 6 SP" }), { required: true, error: errs.level }),
    ),
    field("Temat lub dział", bindInput(f, "topic", { "data-fk": "topic", placeholder: "np. Dodawanie ułamków o różnych mianownikach" }), { required: true, error: errs.topic }),
    field("Wymaganie z podstawy programowej", bindInput(f, "requirement", { "data-fk": "requirement" }), {
      optional: true,
      hint: "Np. „V.4”. Wpisz sam: AI nie zna dokładnych numerów wymagań.",
    }),
    h(
      "div",
      { class: "grid-2" },
      field("Liczba zadań", bindInput(f, "count", { type: "number", min: "1", max: "20", inputmode: "numeric", "data-fk": "count" }), { required: true, error: errs.count, hint: "Od 1 do 20." }),
      field("Czas pisania (minuty)", bindInput(f, "minutes", { type: "number", min: "5", max: "240", inputmode: "numeric", "data-fk": "minutes" }), { optional: true }),
    ),
    typeBoxes,
    radioGroup("Trudność", f, "difficulty", Object.entries(DIFFICULTIES), { fk: "difficulty" }),
    h(
      "details",
      { class: "disclosure", "data-fk": `more-${exam.id}` },
      h("summary", null, "Więcej opcji: Twoje cele, wskazówki, materiał źródłowy"),
      field("Najpierw Ty: czego uczniowie mają się nauczyć i jakich błędów się spodziewasz?", bindTextarea(f, "goals", { "data-fk": "goals" }), {
        optional: true,
        hint: "Twoje własne cele pomagają ocenić propozycje AI krytycznie. Możesz pominąć.",
      }),
      field("Dodatkowe wskazówki dla AI", bindTextarea(f, "hints", { "data-fk": "hints", placeholder: "np. zadania z kontekstem z życia, bez podchwytliwych pytań" }), { optional: true }),
      field("Materiał źródłowy", bindTextarea(f, "source", { "data-fk": "source", rows: 5 }), {
        optional: true,
        hint: "Wklej fragment podręcznika lub notatki. AI oprze zadania na tym tekście.",
      }),
    ),
    notice("info", null, "Nie wpisuj imion, ocen ani informacji o zdrowiu konkretnych uczniów. Opisuj klasę ogólnie."),
    promptDetails(`prompt-${exam.id}`, () => promptPreview(EXAM_RULES, planPrompt({ ...exam, form: { ...f, count: Number(f.count) || f.count } }))),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "submit", class: "btn btn-primary", "data-fk": "plan-submit", disabled: busy }, "Zaproponuj plan klasówki"),
      h("span", { class: "muted" }, costHint(1)),
    ),
  );
}

/** Krótka informacja o koszcie przed wysłaniem. */
function costHint(calls) {
  if (aiMode() === "demo") return "Tryb próbny: bez kosztów.";
  const m = currentModel();
  if (m.custom) return "Koszt zależy od wybranego modelu.";
  return `Szacunkowo do ${usd(estimateUSD(calls))} (model ${m.id}).`;
}

async function submitExamForm(exam) {
  const f = exam.form;
  const errs = {};
  if (!String(f.subject).trim()) errs.subject = "Wpisz przedmiot.";
  if (!String(f.level).trim()) errs.level = "Wpisz klasę lub poziom.";
  if (!String(f.topic).trim()) errs.topic = "Wpisz temat klasówki.";
  const n = Number(f.count);
  if (!Number.isInteger(n) || n < 1 || n > 20) errs.count = "Liczba zadań musi być od 1 do 20.";
  if (!f.types.length) errs.types = "Zaznacz co najmniej jeden typ zadań.";
  if (!showFormErrors(exam.id, errs, ["subject", "level", "topic", "count", "types"])) return;
  f.count = String(n);
  const pii = piiWarnings([exam.title, f.topic, f.goals, f.hints, f.source].join("\n"));
  if (pii.length) {
    const ok = await confirmDialog("Wysłać tekst, w którym mogą być dane osobowe?", "Wyślij mimo to", {
      detail: `W tekście jest chyba: ${pii.join(", ")}. Nie wysyłaj do AI danych uczniów.`,
    });
    if (!ok) return;
  }
  await generatePlan(exam);
}

async function generatePlan(exam) {
  const ctrl = new AbortController();
  const run = (ui.runs[exam.id] = { ctrl, done: 0, total: 0, label: "AI układa plan klasówki…", startedAt: Date.now() });
  delete ui.errors[exam.id];
  rerender();
  announce("AI układa plan klasówki.");
  try {
    const { value, cost } = await ai.plan({ ...exam, form: { ...exam.form, count: Number(exam.form.count) } }, ctrl.signal, (s) => {
      run.status = s;
      requestRender();
    });
    exam.cost += cost;
    if (!exam.title.trim() && value.title) exam.title = String(value.title).trim();
    exam.plan = (value.items || []).map((it) => ({
      id: uid(),
      type: TASK_TYPES[it.type] ? it.type : exam.form.types[0] || "otwarte",
      skill: String(it.skill || "").trim(),
      points: clampPoints(it.points),
    }));
    exam.step = "plan";
    ui.focus = "plan-heading";
    announce(`Plan gotowy: ${exam.plan.length} ${plural(exam.plan.length, "zadanie", "zadania", "zadań")}. Przejrzyj go i zmień, co chcesz.`);
  } catch (e) {
    if (!isAbort(e)) setDocError(exam.id, e);
  } finally {
    delete ui.runs[exam.id];
    touch(exam);
    rerender();
  }
}

function examPlanView(exam) {
  const busy = !!ui.runs[exam.id];
  const total = exam.plan.reduce((s, p) => s + p.points, 0);
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= exam.plan.length) return;
    [exam.plan[i], exam.plan[j]] = [exam.plan[j], exam.plan[i]];
    ui.focus = `plan-${d < 0 ? "up" : "down"}-${exam.plan[j].id}`;
    if (!document.querySelector(`[data-fk="${ui.focus}"]`)) ui.focus = `plan-type-${exam.plan[j].id}`;
    announce(`Zadanie przeniesione na pozycję ${j + 1} z ${exam.plan.length}.`);
    touch(exam);
    rerender();
  };
  return h(
    "section",
    { class: "stack", "aria-labelledby": "plan-heading" },
    h("h2", { id: "plan-heading", tabindex: "-1", "data-fk": "plan-heading" }, "2. Plan klasówki"),
    notice("ai", "To propozycja AI", "Zmień typy, punkty i to, co sprawdza każde zadanie. Zadania powstaną dokładnie według tego planu."),
    h(
      "ol",
      { class: "plan-list" },
      exam.plan.map((p, i) =>
        h(
          "li",
          { class: "plan-row" },
          h("p", { class: "plan-no" }, `Zadanie ${i + 1}`),
          h(
            "div",
            { class: "plan-fields" },
            field(
              "Typ",
              bindSelect(p, "type", Object.entries(TASK_TYPES).map(([k, t]) => [k, t.label]), {
                "data-fk": `plan-type-${p.id}`,
                onValue: () => {
                  touch(exam);
                },
              }),
            ),
            field("Co sprawdza", bindInput(p, "skill", { "data-fk": `plan-skill-${p.id}` })),
            field(
              "Punkty",
              h("input", {
                type: "number",
                min: "1",
                max: "20",
                inputmode: "numeric",
                value: p.points,
                "data-fk": `plan-pts-${p.id}`,
                onChange: (e) => {
                  p.points = clampPoints(e.target.value);
                  touch(exam);
                  rerender();
                },
              }),
            ),
          ),
          h(
            "div",
            { class: "actions" },
            i > 0 ? btn("W górę", () => move(i, -1), { kind: "small", fk: `plan-up-${p.id}`, icon: "↑", "aria-label": `Przenieś zadanie ${i + 1} w górę` }) : null,
            i < exam.plan.length - 1 ? btn("W dół", () => move(i, 1), { kind: "small", fk: `plan-down-${p.id}`, icon: "↓", "aria-label": `Przenieś zadanie ${i + 1} w dół` }) : null,
            btn(
              "Usuń",
              () => {
                exam.plan.splice(i, 1);
                ui.focus = "plan-add";
                announce(`Usunięto zadanie ${i + 1} z planu.`);
                touch(exam);
                rerender();
              },
              { kind: "small-danger", fk: `plan-del-${p.id}`, "aria-label": `Usuń zadanie ${i + 1} z planu` },
            ),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      btn(
        "Dodaj zadanie do planu",
        () => {
          const type = exam.form.types[0] || "otwarte";
          exam.plan.push({ id: uid(), type, skill: "", points: TASK_TYPES[type].points });
          ui.focus = `plan-skill-${exam.plan.at(-1).id}`;
          touch(exam);
          rerender();
        },
        { fk: "plan-add", icon: "+" },
      ),
      h("span", { class: "muted" }, `Razem: ${exam.plan.length} ${plural(exam.plan.length, "zadanie", "zadania", "zadań")}, ${total} pkt`),
    ),
    h(
      "div",
      { class: "actions actions-main" },
      btn(`Napisz zadania według planu (${exam.plan.length})`, () => writeTasks(exam), { kind: "primary", fk: "write-tasks", disabled: busy || !exam.plan.length }),
      h("span", { class: "muted" }, costHint(exam.plan.filter((p) => !exam.tasks.some((t) => t.planId === p.id && t.status === "ready")).length)),
      btn(
        "Zaproponuj inny plan",
        () => {
          generatePlan(exam);
        },
        { fk: "replan", disabled: busy },
      ),
    ),
  );
}

async function writeTasks(exam, onlyIds) {
  const errs = exam.plan.filter((p) => !p.skill.trim());
  if (errs.length) {
    ui.focus = `plan-skill-${errs[0].id}`;
    setDocError(exam.id, new AppError(`Uzupełnij „Co sprawdza” w zadaniu ${exam.plan.indexOf(errs[0]) + 1}: AI pisze zadanie według tego opisu.`));
    rerender();
    return;
  }
  // Zadania już napisane dla tych samych punktów planu zostają. Zadania z usuniętych punktów znikają.
  const orphan = exam.tasks.filter((t) => !exam.plan.some((p) => p.id === t.planId));
  if (orphan.some(isKept)) {
    const ok = await confirmDialog(`Usunąć ${orphan.length} ${plural(orphan.length, "zadanie", "zadania", "zadań")} spoza planu?`, "Usuń i pisz dalej", {
      detail: "Te zadania były w klasówce, ale ich punkty usunięto z planu. Wśród nich są zaakceptowane.",
    });
    if (!ok) return;
  }
  exam.tasks = exam.plan.map(
    (p) =>
      exam.tasks.find((t) => t.planId === p.id) || {
        id: uid(),
        planId: p.id,
        status: "waiting",
        draft: null,
        original: null,
        decision: "proposal",
        undo: null,
        noteDismissed: false,
        error: null,
      },
  );
  // Punkty i typ z planu obowiązują także w gotowych zadaniach.
  for (const t of exam.tasks) {
    const p = exam.plan.find((x) => x.id === t.planId);
    if (t.draft && p) t.draft.points = p.points;
  }
  const todo = onlyIds ? exam.tasks.filter((t) => onlyIds.includes(t.id)) : exam.tasks.filter((t) => t.status !== "ready" || (t.draft && t.draft.type !== exam.plan.find((p) => p.id === t.planId)?.type));
  exam.step = "przeglad";
  ui.focus = "page-title";
  touch(exam);
  if (todo.length) await runTasks(exam, todo);
  else rerender();
}

async function runTasks(exam, todo) {
  const ctrl = new AbortController();
  const run = (ui.runs[exam.id] = { ctrl, done: 0, total: todo.length, label: "AI pisze zadania według planu…", startedAt: Date.now() });
  delete ui.errors[exam.id];
  for (const t of todo) {
    t.status = "waiting";
    t.error = null;
  }
  rerender();
  announce(`AI pisze ${todo.length} ${plural(todo.length, "zadanie", "zadania", "zadań")}. Karty pojawiają się po kolei.`);
  let fatal = null;
  await pool(todo, CONFIG.concurrency, async (task) => {
    if (ctrl.signal.aborted) {
      task.status = "stopped";
      return;
    }
    const index = exam.plan.findIndex((p) => p.id === task.planId);
    const slot = exam.plan[index];
    task.status = "loading";
    run.label = `Piszę zadanie ${index + 1}: ${TASK_TYPES[slot.type].label.toLowerCase()}, ${slot.skill}`;
    requestRender();
    try {
      const { value, cost } = await ai.task(exam, slot, index, ctrl.signal, (s) => {
        run.status = s;
        requestRender();
      });
      exam.cost += cost;
      const draft = normalizeTask(value, slot);
      Object.assign(task, { draft, original: clone(draft), status: "ready", decision: "proposal", undo: null, noteDismissed: false });
    } catch (e) {
      if (isAbort(e)) task.status = "stopped";
      else {
        task.status = "error";
        task.error = e.message;
        if (e.fatal && !fatal) {
          fatal = e;
          ctrl.abort();
        }
      }
    }
    run.done++;
    run.status = "";
    save();
    requestRender();
  });
  delete ui.runs[exam.id];
  for (const t of exam.tasks) if (t.status === "waiting" || t.status === "loading") t.status = "stopped";
  if (fatal) setDocError(exam.id, fatal);
  const ready = todo.filter((t) => t.status === "ready").length;
  if (!fatal) announce(ctrl.signal.aborted ? `Zatrzymano. Gotowe: ${ready} z ${todo.length}.` : `Gotowe: ${ready} z ${todo.length}. Przejrzyj propozycje.`);
  touch(exam);
  rerender();
}

function examReviewView(exam, c) {
  const busy = !!ui.runs[exam.id];
  const unfinished = exam.tasks.filter((t) => t.status === "stopped" || t.status === "error");
  const kept = exam.tasks.filter(isKept);
  const n = exam.tasks.length;
  const onChange = (msg) => {
    touch(exam);
    const cc = examCounts(exam);
    announce(`${msg} ${cc.open} do przejrzenia.`);
    rerender();
  };
  const moveKept = (task, d) => {
    const i = exam.tasks.indexOf(task);
    let j = i + d;
    while (j >= 0 && j < n && !isKept(exam.tasks[j])) j += d;
    if (j < 0 || j >= n) return;
    [exam.tasks[i], exam.tasks[j]] = [exam.tasks[j], exam.tasks[i]];
    const pi = exam.plan.findIndex((p) => p.id === exam.tasks[i].planId);
    const pj = exam.plan.findIndex((p) => p.id === exam.tasks[j].planId);
    if (pi >= 0 && pj >= 0) [exam.plan[pi], exam.plan[pj]] = [exam.plan[pj], exam.plan[pi]];
    ui.focus = `kept-${d < 0 ? "up" : "down"}-${task.id}`;
    const pos = exam.tasks.filter(isKept).indexOf(task) + 1;
    announce(`Zadanie przeniesione na pozycję ${pos} z ${exam.tasks.filter(isKept).length}.`);
    touch(exam);
    rerender();
  };
  return h(
    "div",
    { class: "stack" },
    h(
      "div",
      { class: "review-bar" },
      h("p", { class: "counter" }, `${n} ${plural(n, "zadanie", "zadania", "zadań")} · ${c.reviewed} ${plural(c.reviewed, "przejrzane", "przejrzane", "przejrzanych")} · `, h("strong", null, `${c.open} do decyzji`)),
      h(
        "label",
        { class: "switch" },
        h("input", {
          type: "checkbox",
          checked: exam.hideKey,
          "data-fk": "hide-key",
          onChange: (e) => {
            exam.hideKey = e.target.checked;
            ui.showKey.clear();
            touch(exam);
            rerender();
          },
        }),
        h("span", null, "Rozwiąż sam, potem porównaj (ukryj klucz)"),
      ),
    ),
    unfinished.length && !busy
      ? notice("warn", `${unfinished.length} ${plural(unfinished.length, "zadanie nie zostało napisane", "zadania nie zostały napisane", "zadań nie zostało napisanych")}.`, null, [
          btn("Dokończ resztę", () => runTasks(exam, unfinished), { kind: "primary", fk: "finish-rest" }),
        ])
      : null,
    h(
      "div",
      { class: "two-pane" },
      h(
        "section",
        { class: "pane-main", "aria-label": "Propozycje zadań" },
        h("h2", { class: "sr-only" }, "Propozycje zadań"),
        exam.tasks.map((t, i) => taskCard(exam, t, i, n, onChange, busy)),
      ),
      h(
        "aside",
        { class: "pane-side", "aria-labelledby": "mine-heading" },
        h("h2", { id: "mine-heading" }, "Twoja klasówka"),
        kept.length
          ? h(
              "ol",
              { class: "mine-list" },
              kept.map((t, k) =>
                h(
                  "li",
                  null,
                  h("span", { class: "mine-text" }, `${t.draft.content.slice(0, 70)}${t.draft.content.length > 70 ? "…" : ""}`),
                  h("span", { class: "muted small" }, ` ${TASK_TYPES[t.draft.type].short}, ${plNum(t.draft.points)} pkt`),
                  h(
                    "span",
                    { class: "mine-actions" },
                    k > 0 ? btn("W górę", () => moveKept(t, -1), { kind: "small", fk: `kept-up-${t.id}`, icon: "↑", "aria-label": `Przenieś zadanie ${k + 1} w górę` }) : null,
                    k < kept.length - 1 ? btn("W dół", () => moveKept(t, 1), { kind: "small", fk: `kept-down-${t.id}`, icon: "↓", "aria-label": `Przenieś zadanie ${k + 1} w dół` }) : null,
                  ),
                ),
              ),
            )
          : h("p", { class: "muted" }, "Tu pojawią się zadania, które zaakceptujesz albo poprawisz. Tylko one trafią na wydruk."),
        h("p", { class: "total" }, `Razem: ${c.kept} ${plural(c.kept, "zadanie", "zadania", "zadań")}, ${plNum(c.points)} pkt`),
        btn(
          "Dalej: wydruk",
          () => {
            exam.step = "wydruk";
            ui.focus = "page-title";
            touch(exam);
            rerender();
          },
          { kind: c.open === 0 && c.kept > 0 ? "primary" : "secondary", fk: "to-print", disabled: !c.kept },
        ),
      ),
    ),
  );
}

function taskCard(exam, task, i, n, onChange, busy) {
  const name = `zadania ${i + 1}`;
  const headId = `th-${task.id}`;
  const slot = exam.plan.find((p) => p.id === task.planId) || { type: task.draft?.type || "otwarte", skill: "", points: 1 };
  const d = task.draft;
  const state_ = task.status === "ready" ? task.decision : task.status;
  const badges = h(
    "p",
    { class: "badges" },
    h("span", { class: "badge" }, TASK_TYPES[d?.type || slot.type].label),
    h("span", { class: "badge" }, `${plNum(d?.points ?? slot.points)} pkt`),
    task.status === "ready" ? h("span", { class: `badge badge-${task.decision}` }, DECISION_LABEL[task.decision]) : null,
  );
  const head = h("header", { class: "card-head" }, h("h3", { id: headId, tabindex: "-1", "data-fk": headId }, `Zadanie ${i + 1} z ${n}`), badges);
  const regenBusy = ui.busy?.[task.id];

  let body;
  if (task.status === "waiting" || task.status === "loading") {
    body = h("div", { class: "skeleton", "aria-hidden": "true" }, h("p", null, task.status === "loading" ? "AI pisze to zadanie…" : "Czeka w kolejce…"), h("p", { class: "muted small" }, `Sprawdza: ${slot.skill}`), h("div", { class: "sk-line" }), h("div", { class: "sk-line short" }));
  } else if (task.status === "error" || task.status === "stopped") {
    body = h(
      "div",
      null,
      h("p", { class: task.status === "error" ? "error-text" : "muted" }, task.status === "error" ? `Nie udało się: ${task.error}` : "Przerwane przed napisaniem."),
      h("p", { class: "muted small" }, `Sprawdza: ${slot.skill}`),
      btn("Napisz to zadanie", () => runTasks(exam, [task]), { fk: `retry-${task.id}`, disabled: busy, icon: "↻" }),
    );
  } else if (ui.edit[task.id]) {
    body = taskEditor(exam, task, name, onChange);
  } else {
    const keyHidden = exam.hideKey && !ui.showKey.has(task.id);
    const checks = keyHidden ? [] : checkTask(d);
    const problem = checks.find((x) => x.status === "problem");
    const okLine = checks.find((x) => x.status === "ok" || x.status === "unverified");
    const rejected = task.decision === "rejected";
    body = h(
      "div",
      { class: rejected ? "is-collapsed" : null },
      h("p", { class: "task-content" }, d.content),
      !rejected && d.options
        ? h(
            "ol",
            { class: "options" },
            d.options.map((o, j) => h("li", null, h("span", { class: "opt-letter" }, `${LETTERS[j]}.`), " ", o)),
          )
        : null,
      !rejected
        ? keyHidden
          ? btn(
              "Pokaż klucz",
              () => {
                ui.showKey.add(task.id);
                ui.focus = `key-${task.id}`;
                rerender();
              },
              { kind: "small", fk: `showkey-${task.id}`, icon: "👁" },
            )
          : h(
              "div",
              { class: "key", tabindex: "-1", "data-fk": `key-${task.id}` },
              h("p", null, h("strong", null, "Klucz: "), d.answer || "—"),
              d.solution ? h("p", { class: "muted" }, h("strong", null, "Rozwiązanie / punktacja: "), d.solution) : null,
            )
        : null,
      !rejected && d.skill ? h("p", { class: "muted small" }, `Sprawdza: ${d.skill}`) : null,
      !rejected && okLine ? h("p", { class: `guard guard-${okLine.status}` }, h("span", { "aria-hidden": "true" }, okLine.status === "ok" ? "✓ " : "? "), `Strażnik klucza: ${okLine.message}`) : null,
      !rejected ? checkNote(task, problem ? problem.message : keyHidden ? null : d.check_note, problem ? "strażnik klucza" : "uwaga AI", onChange) : null,
    );
  }

  let footer = null;
  if (task.status === "ready" && !ui.edit[task.id]) {
    if (regenBusy) {
      footer = h("div", { class: "decision-bar" }, h("span", { class: "decision-state" }, "AI pisze nową wersję…"), btn("Przerwij", () => regenBusy.abort(), { kind: "danger", fk: `regen-stop-${task.id}` }));
    } else if (ui.regen[task.id]) {
      footer = regenPanel(task, { onSubmit: (reason) => regenerateTask(exam, task, reason), onCancel: () => rerender() });
    } else {
      footer = decisionBar(task, {
        name,
        onChange,
        canRegen: !busy,
        onEdit: () => {
          ui.edit[task.id] = { ...clone(task.draft), options: clone(task.draft.options), points: String(task.draft.points) };
          ui.focus = `ed-content-${task.id}`;
          rerender();
        },
        onRegen: () => {
          ui.regen[task.id] = { reasons: new Set(), text: "" };
          ui.focus = `rr-${task.id}-${REGEN_REASONS[0]}`;
          rerender();
        },
      });
    }
  }
  return h("article", { class: `card card-${state_}`, "aria-labelledby": headId, id: `card-${task.id}` }, head, body, footer);
}

function taskEditor(exam, task, name, onChange) {
  const buf = ui.edit[task.id];
  const errs = buf.errors || {};
  const close = () => {
    delete ui.edit[task.id];
    ui.focus = `edit-${task.id}`;
  };
  return h(
    "form",
    {
      class: "editor",
      novalidate: true,
      onSubmit: (e) => {
        e.preventDefault();
        const errors = {};
        if (!buf.content.trim()) errors.content = "Treść zadania nie może być pusta.";
        const pts = Number(String(buf.points).replace(",", "."));
        if (!(pts > 0) || pts > 50) errors.points = "Punkty: od 0,5 do 50.";
        if (buf.type === "zamkniete" && buf.options.filter((o) => o.trim()).length < 2) errors.options = "Zadanie zamknięte potrzebuje co najmniej dwóch odpowiedzi.";
        if (Object.keys(errors).length) {
          buf.errors = errors;
          ui.focus = errors.content ? `ed-content-${task.id}` : errors.options ? `ed-opt-${task.id}-0` : `ed-pts-${task.id}`;
          rerender();
          return;
        }
        const draft = {
          ...task.draft,
          content: buf.content.trim(),
          options: buf.type === "zamkniete" ? buf.options.map((o) => o.trim()).filter(Boolean) : null,
          answer: buf.answer.trim(),
          solution: buf.solution.trim(),
          points: Math.round(pts * 2) / 2,
        };
        decide.saveEdit(task, draft);
        const p = exam.plan.find((x) => x.id === task.planId);
        if (p) p.points = Math.max(1, Math.round(draft.points));
        close();
        onChange(`Zapisano Twoją wersję ${name}.`);
      },
    },
    field("Treść zadania", h("textarea", { rows: 4, value: buf.content, "data-fk": `ed-content-${task.id}`, onInput: (e) => (buf.content = e.target.value) }), { error: errs.content }),
    buf.type === "zamkniete"
      ? h(
          "fieldset",
          { class: `choice-group${errs.options ? " has-error" : ""}` },
          h("legend", null, "Odpowiedzi"),
          errs.options ? h("p", { class: "error-text" }, errs.options) : null,
          buf.options.map((o, j) =>
            field(`Odpowiedź ${LETTERS[j]}`, h("input", { type: "text", value: o, "data-fk": `ed-opt-${task.id}-${j}`, onInput: (e) => (buf.options[j] = e.target.value) })),
          ),
          buf.options.length < 6
            ? btn(
                "Dodaj odpowiedź",
                () => {
                  buf.options.push("");
                  ui.focus = `ed-opt-${task.id}-${buf.options.length - 1}`;
                  rerender();
                },
                { kind: "small", fk: `ed-addopt-${task.id}`, icon: "+" },
              )
            : null,
        )
      : null,
    h(
      "div",
      { class: "grid-2" },
      field("Klucz", h("input", { type: "text", value: buf.answer, "data-fk": `ed-ans-${task.id}`, onInput: (e) => (buf.answer = e.target.value) }), {
        hint: buf.type === "zamkniete" ? "Litera poprawnej odpowiedzi, np. B." : buf.type === "obliczeniowe" ? "Wynik jedną liczbą, np. x = 5." : null,
      }),
      field("Punkty", h("input", { type: "text", inputmode: "decimal", value: buf.points, "data-fk": `ed-pts-${task.id}`, onInput: (e) => (buf.points = e.target.value) }), { error: errs.points }),
    ),
    field("Rozwiązanie / punktacja", h("textarea", { rows: 2, value: buf.solution, "data-fk": `ed-sol-${task.id}`, onInput: (e) => (buf.solution = e.target.value) }), { optional: true }),
    h(
      "div",
      { class: "actions" },
      h("button", { type: "submit", class: "btn btn-primary", "data-fk": `ed-save-${task.id}` }, "Zapisz moją wersję"),
      btn(
        "Anuluj",
        () => {
          close();
          rerender();
        },
        { fk: `ed-cancel-${task.id}` },
      ),
    ),
  );
}

async function regenerateTask(exam, task, reason) {
  const index = exam.plan.findIndex((p) => p.id === task.planId);
  const slot = exam.plan[index];
  const ctrl = new AbortController();
  ui.busy = ui.busy || {};
  ui.busy[task.id] = ctrl;
  ui.focus = `regen-stop-${task.id}`;
  rerender();
  announce(`AI pisze nową wersję zadania ${index + 1}.`);
  try {
    const { value, cost } = await ai.task(exam, slot, index, ctrl.signal, null, { previous: task.draft, reason });
    exam.cost += cost;
    decide.replaceAI(task, normalizeTask(value, slot));
    ui.focus = `th-${task.id}`;
    announce(`Nowa wersja zadania ${index + 1} gotowa. Poprzednią przywrócisz przyciskiem Cofnij.`);
  } catch (e) {
    if (!isAbort(e)) setDocError(exam.id, e);
    ui.focus = `regen-${task.id}`;
  } finally {
    delete ui.busy[task.id];
    touch(exam);
    rerender();
  }
}

// ---------------------------------------------------------------------------------------------
// Wydruk

function examPrintView(exam, c) {
  const pr = exam.print;
  return h(
    "section",
    { class: "stack", "aria-labelledby": "print-heading" },
    h("h2", { id: "print-heading" }, "4. Wydruk"),
    c.open > 0
      ? notice("warn", `${c.open} ${plural(c.open, "zadanie nie zostało przejrzane", "zadania nie zostały przejrzane", "zadań nie zostało przejrzanych")}.`, `Na wydruk trafią tylko zaakceptowane i poprawione (${c.kept}). Możesz drukować już teraz albo najpierw je przejrzeć.`, [
          btn(
            "Wróć do przeglądu",
            () => {
              exam.step = "przeglad";
              ui.focus = "page-title";
              rerender();
            },
            { fk: "back-review" },
          ),
        ])
      : null,
    h(
      "div",
      { class: "print-options" },
      sheetStylePicker({
        legend: "Styl wydruku arkusza",
        value: sheetStyleFor(exam).id,
        fk: "print-style",
        note: "Styl zmienia tylko arkusz ucznia: pismo, marginesy i miejsce na odpowiedź. Klucz wygląda zawsze tak samo. Styl dla nowych klasówek ustawisz w Ustawieniach.",
        onPick: (id) => {
          pr.style = id;
          touch(exam);
          announce(`Styl arkusza: ${findSheetStyle(id).name}. Podgląd poniżej się zmienił.`);
          rerender();
        },
      }),
      h(
        "div",
        { class: "grid-2" },
        field("Grupa", bindInput(pr, "group", { "data-fk": "print-group", placeholder: "np. A", onValue: () => requestRenderPreview(exam) }), { optional: true }),
        h(
          "label",
          { class: "switch" },
          h("input", {
            type: "checkbox",
            checked: pr.withScale,
            "data-fk": "print-scale",
            onChange: (e) => {
              pr.withScale = e.target.checked;
              touch(exam);
              rerender();
            },
          }),
          h("span", null, "Skala ocen w kluczu (z Ustawień)"),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions actions-main" },
      btn("Drukuj arkusz i klucz", () => printExam(exam, "oba"), { kind: "primary", fk: "print-both", disabled: !c.kept, icon: "⎙" }),
      btn("Tylko arkusz ucznia", () => printExam(exam, "arkusz"), { fk: "print-sheet", disabled: !c.kept }),
      btn("Tylko klucz", () => printExam(exam, "klucz"), { fk: "print-key", disabled: !c.kept }),
      btn(
        "Kopiuj jako tekst",
        async (e) => {
          const ok = await copyText(examAsText(exam));
          e.target.closest(".actions").querySelector(".copy-status").textContent = ok ? "Skopiowano. Wklej np. do Worda." : "Nie udało się skopiować.";
        },
        { fk: "copy-text", disabled: !c.kept },
      ),
      h("span", { class: "muted copy-status", "aria-live": "polite" }),
    ),
    h("p", { class: "hint" }, "W oknie drukowania wybierz drukarkę albo „Zapisz jako PDF”. Arkusz jest czarno-biały."),
    h("h3", null, "Podgląd"),
    h("div", { class: "paper-preview", id: "paper-preview" }, examSheet(exam), examKey(exam)),
  );
}

function requestRenderPreview(exam) {
  const el = $("#paper-preview");
  if (el) el.replaceChildren(examSheet(exam), examKey(exam));
}

function answerLines(count) {
  return h(
    "div",
    { class: "answer-lines", "aria-hidden": "true" },
    Array.from({ length: count }, () => h("div", { class: "line" })),
  );
}

function examSheet(exam) {
  const tasks = exam.tasks.filter(isKept);
  const total = tasks.reduce((s, t) => s + Number(t.draft.points), 0);
  const pr = exam.print;
  const st = sheetStyleFor(exam);
  return h(
    "section",
    { class: `sheet sheet-student sheet-${st.id}${st.frame ? " sheet-framed" : ""}`, "data-style": st.id, style: { "--sheet-fs": `${st.fontSize}pt`, "--line-gap": `${st.lineGap}pt`, "--task-gap": `${st.taskGap}pt` } },
    h(
      "table",
      { class: "sheet-head" },
      h("tbody", null, h("tr", null, h("td", null, "Imię i nazwisko: ", h("span", { class: "blank wide" })), h("td", null, "Klasa: ", h("span", { class: "blank" })), h("td", null, "Data: ", h("span", { class: "blank" }))), h("tr", null, h("td", { colspan: "2" }, pr.group ? `Grupa ${pr.group}` : "Grupa: ", pr.group ? null : h("span", { class: "blank" })), h("td", null, `Punkty: ____ / ${plNum(total)}`))),
    ),
    h("h2", { class: "sheet-title" }, exam.title || exam.form.topic),
    h("p", { class: "sheet-meta" }, [exam.form.subject, exam.form.level, exam.form.minutes ? `czas: ${exam.form.minutes} min` : null].filter(Boolean).join(" · ")),
    h(
      "ol",
      { class: "sheet-tasks" },
      tasks.map((t, i) => sheetTask(t, i, st)),
    ),
  );
}

/** Jedno zadanie na arkuszu ucznia, w danym stylu wydruku. */
function sheetTask(t, i, st) {
  const pts = plNum(t.draft.points);
  const type = t.draft.type;
  const lines = writingLinesFor(type, st);
  const area = lines ? (st.answer === "grid" ? h("div", { class: "answer-grid", "aria-hidden": "true", style: { "--rows": String(gridRowsFor(type, st)) } }) : answerLines(lines)) : null;
  return h(
    "li",
    { class: "sheet-task" },
    st.frame ? h("p", { class: "frame-head" }, h("strong", null, `Zadanie ${i + 1}.`), h("span", { class: "score-box" }, `…… / ${pts} pkt`)) : null,
    h("p", null, h("span", { class: "task-text" }, t.draft.content), st.frame ? null : h("span", { class: "pts" }, ` (${pts} pkt)`)),
    type === "zamkniete"
      ? h("ol", { class: "sheet-options" }, t.draft.options.map((o, j) => h("li", null, h("span", { class: "box", "aria-hidden": "true" }, "☐"), ` ${LETTERS[j]}. ${o}`)))
      : type === "prawda-falsz"
        ? h("p", { class: "tf" }, "☐ Prawda     ☐ Fałsz")
        : null,
    type === "obliczeniowe" ? h("p", { class: "calc-label" }, "Obliczenia:") : null,
    area,
    type === "obliczeniowe" ? h("p", { class: "calc-answer" }, "Odpowiedź: ", h("span", { class: "blank answer-blank" })) : null,
  );
}

function examKey(exam) {
  const tasks = exam.tasks.filter(isKept);
  const total = tasks.reduce((s, t) => s + Number(t.draft.points), 0);
  const step = tasks.every((t) => Number.isInteger(Number(t.draft.points))) ? 1 : 0.5;
  const scale = state.settings.gradeScale;
  const rows = exam.print.withScale && !scaleProblems(scale).length ? gradeTable(scale, total, step) : [];
  return h(
    "section",
    { class: "sheet sheet-key" },
    h("h2", { class: "sheet-title" }, `Klucz odpowiedzi: ${exam.title || exam.form.topic}`, exam.print.group ? ` (grupa ${exam.print.group})` : ""),
    h(
      "ol",
      { class: "key-list" },
      tasks.map((t) => h("li", null, h("p", null, h("strong", null, t.draft.answer || "—"), ` (${plNum(t.draft.points)} pkt)`), t.draft.solution ? h("p", { class: "key-solution" }, t.draft.solution) : null)),
    ),
    rows.length
      ? h(
          "table",
          { class: "grade-table" },
          h("caption", null, `Skala ocen (suma: ${plNum(total)} pkt)`),
          h("thead", null, h("tr", null, h("th", { scope: "col" }, "Ocena"), h("th", { scope: "col" }, "Próg"), h("th", { scope: "col" }, "Punkty"))),
          h(
            "tbody",
            null,
            rows.map((r, i) => h("tr", null, h("td", null, r.label), h("td", null, i === 0 ? `poniżej ${plNum(rows[1]?.from ?? 0)}%` : `od ${plNum(r.from)}%`), h("td", null, pointRange(r)))),
          ),
        )
      : null,
  );
}

function examAsText(exam) {
  const tasks = exam.tasks.filter(isKept);
  const lines = [exam.title || exam.form.topic, ""];
  tasks.forEach((t, i) => {
    lines.push(`${i + 1}. ${t.draft.content} (${plNum(t.draft.points)} pkt)`);
    if (t.draft.options) t.draft.options.forEach((o, j) => lines.push(`   ${LETTERS[j]}. ${o}`));
    lines.push("");
  });
  lines.push("KLUCZ ODPOWIEDZI", "");
  tasks.forEach((t, i) => lines.push(`${i + 1}. ${t.draft.answer}${t.draft.solution ? ` (${t.draft.solution})` : ""}`));
  return lines.join("\n");
}

function printExam(exam, what) {
  const nodes = [];
  if (what !== "klucz") nodes.push(examSheet(exam));
  if (what !== "arkusz") nodes.push(examKey(exam));
  printNodes(nodes, "exam");
}

/** Drukuje podane elementy: wkłada je do #print-root, a CSS drukuje tylko ten pojemnik. */
function printNodes(nodes, kind) {
  const root = $("#print-root");
  root.replaceChildren(...nodes);
  document.body.dataset.print = kind;
  const cleanup = () => {
    root.replaceChildren();
    delete document.body.dataset.print;
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
}

// ---------------------------------------------------------------------------------------------
// Lista klasówek

function viewExamList() {
  document.title = "Klasówki · Nauczyciel Plus";
  return docListView({
    title: "Klasówki",
    lead: "Sprawdziany i kartkówki. AI proponuje plan i zadania, Ty decydujesz o każdym.",
    items: state.exams,
    route: "klasowki",
    newLabel: "Nowa klasówka",
    create: () => {
      const e = newExam();
      state.exams.unshift(e);
      save();
      return e.id;
    },
    describe: (e) => {
      const c = examCounts(e);
      return `${e.tasks.length} ${plural(e.tasks.length, "zadanie", "zadania", "zadań")} · ${c.kept} w klasówce · ${c.open} do decyzji`;
    },
    titleOf: (e) => e.title || e.form.topic || "Klasówka bez tytułu",
    remove: (e) => (state.exams = state.exams.filter((x) => x !== e)),
  });
}
