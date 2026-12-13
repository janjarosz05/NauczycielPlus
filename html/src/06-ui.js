// Wspólne klocki interfejsu: przerysowanie widoku, pola formularza, karta propozycji z decyzją,
// wskaźnik kroków, komunikaty, okno potwierdzenia.

/** Stan chwilowy (nie zapisuje się): otwarte panele, bufory edycji, trwające generowania. */
const ui = {
  open: new Set(), // otwarte <details> (po data-fk)
  edit: {}, // id karty → bufor edycji
  regen: {}, // id karty → { reasons: Set, text }
  runs: {}, // id dokumentu → { ctrl, done, total, label, startedAt, status }
  errors: {}, // id dokumentu → AppError
  formErrors: {}, // id dokumentu → { pole: komunikat }
  showKey: new Set(), // id zadań z odsłoniętym kluczem
  focus: null, // data-fk elementu, który ma dostać fokus po przerysowaniu
  stream: {}, // id researchu → tekst w trakcie pisania
  busy: {}, // id karty → AbortController, gdy AI pisze jej nową wersję
  present: null, // pokaz slajdów: { id, index }
};

let currentView = () => h("p", null, "Ładowanie…");
let renderQueued = false;

/**
 * Przerysowuje bieżący widok. Zachowuje fokus (po data-fk), zaznaczenie w polu tekstowym
 * i przewinięcie, żeby nauczyciel nie zgubił miejsca, gdy w tle dochodzą nowe karty.
 */
function rerender() {
  renderQueued = false;
  const main = $("#main");
  const active = document.activeElement;
  const fk = active && active !== main ? active.dataset?.fk : null;
  let sel = null;
  try {
    if (fk && typeof active.selectionStart === "number") sel = [active.selectionStart, active.selectionEnd];
  } catch {
    sel = null;
  }
  const y = window.scrollY;
  main.replaceChildren(currentView());
  postRender(main);
  updateModeBadge();
  const wanted = ui.focus;
  ui.focus = null;
  const target = wanted || fk;
  if (target) {
    const el = main.querySelector(`[data-fk="${CSS.escape(target)}"]`);
    if (el) {
      el.focus({ preventScroll: !wanted });
      if (sel && !wanted) {
        try {
          el.setSelectionRange(sel[0], sel[1]);
        } catch {
          /* pole bez zaznaczenia */
        }
      }
    }
  }
  if (!wanted) window.scrollTo(0, y);
}

/** Przerysowanie w następnej klatce: wiele zmian naraz daje jedno przerysowanie. */
function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(rerender);
}

function postRender(root) {
  for (const d of $$("details[data-fk]", root)) {
    d.open = ui.open.has(d.dataset.fk);
    d.addEventListener("toggle", () => (d.open ? ui.open.add(d.dataset.fk) : ui.open.delete(d.dataset.fk)));
  }
}

// ---- Pola formularza powiązane z obiektem danych ----

function bindInput(obj, key, attrs = {}) {
  const { onValue, ...rest } = attrs;
  return h("input", {
    type: "text",
    ...rest,
    value: obj[key] ?? "",
    onInput: (e) => {
      obj[key] = rest.type === "number" ? e.target.value : e.target.value;
      save();
      onValue?.(e.target.value);
    },
  });
}

function bindTextarea(obj, key, attrs = {}) {
  const { onValue, ...rest } = attrs;
  return h("textarea", {
    rows: 3,
    ...rest,
    value: obj[key] ?? "",
    onInput: (e) => {
      obj[key] = e.target.value;
      save();
      onValue?.(e.target.value);
    },
  });
}

function bindSelect(obj, key, options, attrs = {}) {
  const { onValue, ...rest } = attrs;
  return h(
    "select",
    {
      ...rest,
      onChange: (e) => {
        obj[key] = e.target.value;
        save();
        onValue?.(e.target.value);
      },
    },
    options.map(([v, label]) => h("option", { value: v, selected: String(obj[key]) === String(v) }, label)),
  );
}

/** Pole z etykietą nad kontrolką, podpowiedzią i komunikatem błędu (WCAG 3.3.1, 3.3.2). */
function field(label, control, { hint, error, optional, required } = {}) {
  const id = control.id || control.dataset.fk || `f-${uid()}`;
  control.id = id;
  if (!control.dataset.fk) control.dataset.fk = id;
  const hintId = hint ? `${id}-hint` : null;
  const errId = error ? `${id}-err` : null;
  const described = [hintId, errId].filter(Boolean).join(" ");
  if (described) control.setAttribute("aria-describedby", described);
  if (error) control.setAttribute("aria-invalid", "true");
  if (required) control.required = true;
  return h(
    "div",
    { class: `field${error ? " has-error" : ""}` },
    h("label", { for: id }, label, required ? h("span", { class: "req", "aria-hidden": "true" }, " *") : null, optional ? h("span", { class: "opt" }, " (opcjonalnie)") : null),
    hint ? h("p", { class: "hint", id: hintId }, hint) : null,
    error ? h("p", { class: "error-text", id: errId }, h("span", { "aria-hidden": "true" }, "⚠ "), error) : null,
    control,
  );
}

/** Grupa przycisków-wyborów (radio) w <fieldset> z legendą. */
function radioGroup(legend, obj, key, options, { onValue, hint, fk } = {}) {
  const name = fk || `r-${uid()}`;
  return h(
    "fieldset",
    { class: "choice-group" },
    h("legend", null, legend),
    hint ? h("p", { class: "hint" }, hint) : null,
    h(
      "div",
      { class: "choices" },
      options.map(([v, label, sub]) =>
        h(
          "label",
          { class: "choice" },
          h("input", {
            type: "radio",
            name,
            value: v,
            checked: String(obj[key]) === String(v),
            "data-fk": `${name}-${v}`,
            onChange: () => {
              obj[key] = v;
              save();
              onValue?.(v);
            },
          }),
          h("span", null, label, sub ? h("small", null, sub) : null),
        ),
      ),
    ),
  );
}

// ---- Przyciski ----

function btn(label, onClick, { kind = "secondary", fk, icon, ...attrs } = {}) {
  return h(
    "button",
    { type: "button", class: `btn btn-${kind}`, "data-fk": fk, onClick, ...attrs },
    icon ? h("span", { class: "icon", "aria-hidden": "true" }, icon) : null,
    label,
  );
}

// ---- Komunikaty ----

/** Trwały komunikat w treści strony (zamiast znikających „tostów”). */
function notice(kind, title, text, actions = []) {
  const icons = { info: "ℹ", warn: "⚠", error: "⛔", ok: "✓", ai: "✦" };
  return h(
    "div",
    { class: `notice notice-${kind}` },
    h("span", { class: "notice-icon", "aria-hidden": "true" }, icons[kind] || "ℹ"),
    h("div", { class: "notice-body" }, title ? h("p", { class: "notice-title" }, title) : null, text ? (typeof text === "string" ? h("p", null, text) : text) : null, actions.length ? h("div", { class: "actions" }, actions) : null),
  );
}

/** Komunikat o błędzie AI dla dokumentu: zostaje, aż nauczyciel go zamknie albo spróbuje ponownie. */
function errorNotice(docId) {
  const e = ui.errors[docId];
  if (!e) return null;
  const actions = [];
  if (e.settings) actions.push(h("a", { class: "btn btn-secondary", href: "#/ustawienia" }, "Otwórz Ustawienia"));
  actions.push(
    btn("Zamknij komunikat", () => {
      delete ui.errors[docId];
      rerender();
    }),
  );
  return notice("error", "Nie udało się", e.message, actions);
}

function setDocError(docId, e) {
  ui.errors[docId] = e;
  announceError(e.message);
}

// ---- Okno potwierdzenia: tylko dla kroków nieodwracalnych ----

function confirmDialog(text, confirmLabel, { danger = true, detail } = {}) {
  return new Promise((resolve) => {
    const opener = document.activeElement;
    const dlg = h(
      "dialog",
      { class: "dialog", "aria-labelledby": "dlg-title" },
      h("h2", { id: "dlg-title" }, text),
      detail ? h("p", null, detail) : null,
      h(
        "form",
        { method: "dialog", class: "actions" },
        h("button", { class: "btn btn-secondary", value: "no", autofocus: true }, "Anuluj"),
        h("button", { class: `btn ${danger ? "btn-danger" : "btn-primary"}`, value: "yes" }, confirmLabel),
      ),
    );
    dlg.addEventListener("close", () => {
      resolve(dlg.returnValue === "yes");
      dlg.remove();
      opener?.focus?.();
    });
    $("#overlay-root").append(dlg);
    dlg.showModal();
  });
}

// ---- Wskaźnik kroków ----

function stepsNav(steps, current, onGo) {
  const idx = steps.findIndex((s) => s.id === current);
  return h(
    "nav",
    { class: "steps", "aria-label": "Etapy pracy" },
    h(
      "ol",
      null,
      steps.map((s, i) =>
        h(
          "li",
          { class: i < idx ? "done" : i === idx ? "current" : "" },
          s.enabled
            ? h(
                "button",
                { type: "button", class: "step-btn", "aria-current": i === idx ? "step" : null, "data-fk": `step-${s.id}`, onClick: () => onGo(s.id) },
                h("span", { class: "step-no", "aria-hidden": "true" }, i < idx ? "✓" : String(i + 1)),
                h("span", null, s.label),
              )
            : h("span", { class: "step-btn is-disabled", "aria-disabled": "true" }, h("span", { class: "step-no", "aria-hidden": "true" }, String(i + 1)), h("span", null, s.label)),
        ),
      ),
    ),
  );
}

// ---- Decyzje nauczyciela: wspólne dla zadań, slajdów i akapitów ----
// Każdy element ma: draft (wersja aktualna), original (wersja od AI), decision, undo (stan sprzed decyzji).

function snapshot(item) {
  item.undo = { draft: clone(item.draft), original: clone(item.original), decision: item.decision };
}

const decide = {
  accept(item) {
    snapshot(item);
    item.decision = "accepted";
  },
  reject(item) {
    snapshot(item);
    item.decision = "rejected";
  },
  saveEdit(item, draft) {
    snapshot(item);
    item.draft = draft;
    item.decision = "edited";
  },
  restoreAI(item) {
    snapshot(item);
    item.draft = clone(item.original);
    item.decision = "proposal";
  },
  replaceAI(item, value) {
    snapshot(item);
    item.draft = value;
    item.original = clone(value);
    item.decision = "proposal";
    item.noteDismissed = false;
  },
  undo(item) {
    const u = item.undo;
    if (!u) return;
    item.undo = null;
    item.draft = u.draft;
    item.original = u.original;
    item.decision = u.decision;
  },
};

const DECISION_LABEL = {
  proposal: "Propozycja AI",
  accepted: "Zaakceptowane",
  edited: "Twoja wersja",
  rejected: "Odrzucone",
};

const isKept = (item) => item.status === "ready" && (item.decision === "accepted" || item.decision === "edited");
const isReviewed = (item) => item.status === "ready" && item.decision !== "proposal";

/**
 * Pasek decyzji pod kartą. Przyciski z tekstem (nie same ikony), w grupie z etykietą (WCAG 1.3.1).
 * h: { name: "zadania 3", onChange(msg) } — onChange zapisuje, ogłasza i przerysowuje.
 */
function decisionBar(item, { name, onChange, canRegen = true, onEdit, onRegen }) {
  const act = (fn, msg, focusKey) => () => {
    fn(item);
    ui.focus = focusKey;
    onChange(msg);
  };
  const undoBtn = item.undo ? btn("Cofnij", act(decide.undo, `Cofnięto decyzję dla ${name}.`, `dec-${item.id}`), { fk: `undo-${item.id}`, icon: "↶" }) : null;
  let content;
  if (item.decision === "proposal") {
    content = [
      btn("Akceptuj", act(decide.accept, `Zaakceptowano ${name}.`, `undo-${item.id}`), { kind: "primary", fk: `dec-${item.id}`, icon: "✓" }),
      btn("Edytuj", onEdit, { fk: `edit-${item.id}`, icon: "✎" }),
      canRegen ? btn("Wygeneruj ponownie", onRegen, { fk: `regen-${item.id}`, icon: "↻" }) : null,
      btn("Odrzuć", act(decide.reject, `Odrzucono ${name}.`, `undo-${item.id}`), { kind: "quiet-danger", fk: `rej-${item.id}`, icon: "✕" }),
      undoBtn,
    ];
  } else if (item.decision === "rejected") {
    content = [h("span", { class: "decision-state" }, "Odrzucone"), undoBtn];
  } else {
    content = [
      h("span", { class: "decision-state" }, h("span", { "aria-hidden": "true" }, item.decision === "edited" ? "✎ " : "✓ "), DECISION_LABEL[item.decision]),
      btn("Edytuj", onEdit, { fk: `edit-${item.id}`, icon: "✎" }),
      item.decision === "edited" ? btn("Przywróć wersję AI", act(decide.restoreAI, `Przywrócono wersję AI dla ${name}.`, `dec-${item.id}`), { fk: `restore-${item.id}`, icon: "⟲" }) : null,
      undoBtn,
    ];
  }
  return h("div", { class: "decision-bar", role: "group", "aria-label": `Decyzja dla ${name}`, "data-fk": `bar-${item.id}`, tabindex: "-1" }, content);
}

/** Panel „Wygeneruj ponownie”: gotowe powody + własny opis. Powód idzie do AI. */
function regenPanel(item, { onSubmit, onCancel, reasons = REGEN_REASONS }) {
  const st = (ui.regen[item.id] ||= { reasons: new Set(), text: "" });
  return h(
    "div",
    { class: "regen-panel" },
    h(
      "fieldset",
      { class: "choice-group" },
      h("legend", null, "Co poprawić? Powód trafi do AI."),
      h(
        "div",
        { class: "chips" },
        reasons.map((r) =>
          h(
            "label",
            { class: "chip" },
            h("input", {
              type: "checkbox",
              checked: st.reasons.has(r),
              "data-fk": `rr-${item.id}-${r}`,
              onChange: (e) => (e.target.checked ? st.reasons.add(r) : st.reasons.delete(r)),
            }),
            h("span", null, r),
          ),
        ),
      ),
    ),
    field(
      "Własny opis",
      h("textarea", { rows: 2, value: st.text, "data-fk": `rt-${item.id}`, onInput: (e) => (st.text = e.target.value) }),
      { optional: true },
    ),
    h(
      "div",
      { class: "actions" },
      btn(
        "Wygeneruj nową wersję",
        () => {
          const reason = [...st.reasons, st.text.trim()].filter(Boolean).join("; ");
          delete ui.regen[item.id];
          onSubmit(reason);
        },
        { kind: "primary", fk: `regen-go-${item.id}`, icon: "↻" },
      ),
      btn(
        "Anuluj",
        () => {
          delete ui.regen[item.id];
          ui.focus = `regen-${item.id}`;
          onCancel();
        },
        { fk: `regen-cancel-${item.id}` },
      ),
    ),
  );
}

/** Uwaga „Do sprawdzenia”: najwyżej jedna na kartę, spokojna, z dwiema odpowiedziami. */
function checkNote(item, text, source, onChange) {
  if (!text || item.noteDismissed) return null;
  return h(
    "div",
    { class: "check-note" },
    h("p", null, h("strong", null, "Do sprawdzenia"), source ? h("span", { class: "muted" }, ` (${source})`) : null, ": ", text),
    h(
      "div",
      { class: "actions" },
      btn(
        "Sprawdzone",
        () => {
          item.noteDismissed = true;
          ui.focus = `bar-${item.id}`;
          onChange("Uwaga oznaczona jako sprawdzona.");
        },
        { kind: "small", fk: `note-ok-${item.id}` },
      ),
    ),
  );
}

/** Pasek postępu generowania z przyciskiem Stop (WCAG 2.2.2: nauczyciel może przerwać). */
function runProgress(docId, what) {
  const run = ui.runs[docId];
  if (!run) return null;
  const elapsed = Math.round((Date.now() - run.startedAt) / 1000);
  return h(
    "div",
    { class: "run", "aria-busy": "true" },
    h(
      "div",
      { class: "run-head" },
      h("p", { class: "run-label" }, run.label || `AI pisze ${what}…`),
      btn(
        "Stop",
        () => {
          run.ctrl.abort();
          announce("Zatrzymano. Gotowe karty zostają.");
        },
        { kind: "danger", fk: `stop-${docId}`, icon: "■" },
      ),
    ),
    run.total ? h("progress", { max: run.total, value: run.done, "aria-label": `Postęp: ${run.done} z ${run.total}` }) : h("progress", { "aria-label": "Trwa generowanie" }),
    h(
      "p",
      { class: "muted run-meta", id: `run-meta-${docId}` },
      run.total ? `${run.done} z ${run.total} gotowe` : "",
      run.status ? ` · ${run.status}` : "",
      elapsed >= 20 ? ` · trwa ${elapsed} s` : "",
    ),
  );
}

/** Odświeża co sekundę licznik czasu trwającego generowania (bez przerysowania całej strony). */
setInterval(() => {
  for (const [id, run] of Object.entries(ui.runs)) {
    const el = document.getElementById(`run-meta-${id}`);
    if (!el) continue;
    const elapsed = Math.round((Date.now() - run.startedAt) / 1000);
    el.textContent = [run.total ? `${run.done} z ${run.total} gotowe` : "", run.status || "", elapsed >= 20 ? `trwa ${elapsed} s` : ""].filter(Boolean).join(" · ");
    if (elapsed > 0 && elapsed % 10 === 0) announce("Nadal generuję…");
  }
}, 1000);

/** Szczegóły „Zobacz, co wysyłam do AI” z przyciskiem kopiowania. */
function promptDetails(fk, getText) {
  const out = h("pre", { class: "prompt-preview" });
  const status = h("span", { class: "muted", "aria-live": "polite" });
  const d = h(
    "details",
    { class: "disclosure", "data-fk": fk },
    h("summary", null, "Zobacz, co wysyłam do AI"),
    h("p", { class: "hint" }, "Dokładnie ten tekst dostanie model. Możesz go też skopiować i wkleić np. do ChatGPT."),
    out,
    h(
      "div",
      { class: "actions" },
      btn("Skopiuj", async () => {
        status.textContent = (await copyText(getText())) ? "Skopiowano." : "Nie udało się skopiować: zaznacz tekst i użyj Ctrl+C.";
      }, { kind: "small", fk: `${fk}-copy` }),
      status,
    ),
  );
  d.addEventListener("toggle", () => {
    if (d.open) out.textContent = getText();
  });
  if (ui.open.has(fk)) out.textContent = getText();
  return d;
}

function updateModeBadge() {
  const el = $("#mode-badge");
  if (!el) return;
  const demoMode = aiMode() === "demo";
  el.replaceChildren(
    demoMode
      ? h("a", { href: "#/ustawienia", class: "badge badge-demo" }, "Tryb próbny · AI udawane")
      : h("a", { href: "#/ustawienia", class: "badge badge-live" }, `OpenAI · ${currentModel().id}`),
  );
}

function pageHeader(title, lead, extra) {
  return h(
    "header",
    { class: "page-head" },
    h("h1", { tabindex: "-1", "data-fk": "page-title" }, title),
    lead ? h("p", { class: "lead" }, lead) : null,
    extra || null,
  );
}

/** Pokazuje niepoprawne pola formularza: komunikaty przy polach + fokus na pierwszym. */
function showFormErrors(docId, errors, order) {
  ui.formErrors[docId] = errors;
  const first = order.find((k) => errors[k]);
  if (first) {
    ui.focus = first;
    announceError(`Popraw ${Object.keys(errors).length} ${plural(Object.keys(errors).length, "pole", "pola", "pól")}: ${Object.values(errors).join(" ")}`);
  }
  rerender();
  return !first;
}
