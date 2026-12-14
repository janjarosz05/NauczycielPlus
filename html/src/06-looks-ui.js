// Wybór wyglądu materiałów: miniatury motywów, wybór stylu arkusza i edytor własnego motywu.
// Logika kolorów i czytelności jest w 03-looks.js.

/** Miniatura motywu: z lewej slajd tytułowy, z prawej slajd z treścią i jego ozdoba. */
function swatch(theme) {
  return h(
    "span",
    { class: `swatch deco-${theme.deco}`, style: themeVars(theme), "aria-hidden": "true" },
    h("span", { class: "sw-cover" }, h("span", { class: "sw-cover-title" }), h("span", { class: "sw-cover-mark" })),
    h("span", { class: "sw-paper" }, h("span", { class: "sw-title" }), h("span", { class: "sw-line" }), h("span", { class: "sw-line sw-short" })),
  );
}

/**
 * Wybór motywu: miniatura na motyw (najpierw gotowe, potem własne), pod spodem opis wybranego.
 * Zwykłe pola radio, więc działają strzałki i czytnik ekranu.
 */
function themePicker({ legend, value, onPick, fk, note }) {
  const own = ownThemeList();
  const selected = findTheme(value) || DEFAULT_THEME;
  const option = (t) =>
    h(
      "label",
      { class: "theme-option", title: t.hint },
      h("input", { type: "radio", class: "sr-only", name: fk, value: t.id, checked: t.id === selected.id, "data-fk": `${fk}-${t.id}`, onChange: () => onPick(t.id) }),
      h("span", { class: "swatch-frame" }, swatch(t)),
      h("span", { class: "theme-name" }, t.name),
    );
  return h(
    "fieldset",
    { class: "choice-group theme-picker" },
    h("legend", null, legend),
    note ? h("p", { class: "hint" }, note) : null,
    h("div", { class: "theme-options" }, THEMES.map(option)),
    own.length ? h("p", { class: "muted small" }, "Twoje motywy") : null,
    own.length ? h("div", { class: "theme-options" }, own.map(option)) : null,
    h("p", { class: "muted small" }, h("strong", null, `${selected.name}. `), selected.hint),
  );
}

/** Miniatura kartki: trzy zadania z miejscem na odpowiedź, narysowane tak jak w danym stylu. */
function sheetPage(st) {
  return h(
    "span",
    { class: `mini-page mini-${st.id}`, "aria-hidden": "true" },
    h("span", { class: "mini-head" }),
    [0, 1, 2].map(() => h("span", { class: "mini-task" }, h("span", { class: "mini-text" }), st.answer === "grid" ? h("span", { class: "mini-grid" }) : h("span", { class: "mini-lines" }))),
  );
}

/** Wybór stylu wydruku arkusza: miniatura kartki, nazwa i jedno zdanie opisu. */
function sheetStylePicker({ legend, value, onPick, fk, note }) {
  const selected = findSheetStyle(value) || DEFAULT_SHEET_STYLE;
  return h(
    "fieldset",
    { class: "choice-group" },
    h("legend", null, legend),
    note ? h("p", { class: "hint" }, note) : null,
    h(
      "div",
      { class: "sheet-styles" },
      SHEET_STYLES.map((st) =>
        h(
          "label",
          { class: "sheet-style-option" },
          h("input", { type: "radio", class: "sr-only", name: fk, value: st.id, checked: st.id === selected.id, "data-fk": `${fk}-${st.id}`, "aria-describedby": `${fk}-${st.id}-d`, onChange: () => onPick(st.id) }),
          sheetPage(st),
          h("span", null, h("span", { class: "sheet-style-name" }, st.name), h("span", { class: "muted small", id: `${fk}-${st.id}-d` }, st.hint)),
        ),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Własne motywy (w Ustawieniach)

/** Lista własnych motywów nauczyciela: dodawanie, zmiana i usuwanie. */
function ownThemesSection() {
  const list = state.settings.ownThemes;
  const editing = ui.ownEdit;
  const full = list.length >= MAX_OWN_THEMES;
  const startEdit = (theme, isNew) => {
    ui.ownEdit = { theme: clone(theme), isNew, errors: {} };
    ui.focus = "own-name";
    rerender();
  };
  return h(
    "div",
    { class: "stack own-themes" },
    h("h3", null, "Własne motywy"),
    h("p", { class: "muted" }, "Ułóż motyw z kolorów swojej szkoły albo przedmiotu. Pojawi się obok gotowych motywów tutaj i przy każdej prezentacji."),
    list.length
      ? h(
          "ul",
          { class: "own-list" },
          list.map((o) => {
            const used = themeUsage(o.id);
            return h(
              "li",
              { class: "own-item" },
              h("span", { class: "own-swatch" }, swatch(ownToTheme(o))),
              h(
                "span",
                { class: "own-text" },
                h("strong", null, o.name),
                h("span", { class: "muted small" }, `${used ? `Prezentacje w tym motywie: ${used}` : "Żadna prezentacja nie ma go wybranego wprost"}${o.id === state.settings.slideTheme ? ". To Twój motyw na start" : ""}`),
              ),
              btn("Zmień", () => startEdit(o, false), { kind: "small", fk: `own-edit-${o.id}`, "aria-label": `Zmień motyw ${o.name}` }),
              btn("Usuń", () => removeOwnTheme(o), { kind: "small", fk: `own-del-${o.id}`, "aria-label": `Usuń motyw ${o.name}` }),
            );
          }),
        )
      : null,
    editing
      ? ownThemeEditor(editing)
      : h(
          "div",
          { class: "actions" },
          btn(
            "Ułóż własny motyw",
            () => {
              const from = defaultTheme();
              startEdit({ id: `${OWN_THEME_PREFIX}${uid()}`, name: "", base: baseOf(from), font: from.font, deco: from.deco }, true);
            },
            { fk: "own-new", icon: "+", disabled: full },
          ),
          full ? h("span", { class: "muted small" }, `Masz już ${MAX_OWN_THEMES} własnych motywów. Usuń któryś, żeby dodać nowy.`) : null,
        ),
  );
}

async function removeOwnTheme(o) {
  const used = themeUsage(o.id);
  const isDefault = state.settings.slideTheme === o.id;
  const detail = [used ? `${used} ${plural(used, "prezentacja dostanie", "prezentacje dostaną", "prezentacji dostanie")} motyw na start z Ustawień.` : null, isDefault ? `Motywem na start znów będzie „${DEFAULT_THEME.name}”.` : null].filter(Boolean).join(" ");
  const ok = await confirmDialog(`Usunąć motyw „${o.name}”?`, "Tak, usuń", { detail: detail || "Tego nie da się cofnąć." });
  if (!ok) return;
  state.settings.ownThemes = state.settings.ownThemes.filter((x) => x.id !== o.id);
  if (isDefault) state.settings.slideTheme = DEFAULT_THEME.id;
  for (const p of state.presentations) if (p.theme === o.id) p.theme = "";
  if (ui.ownEdit?.theme.id === o.id) ui.ownEdit = null;
  save();
  announce(`Usunięto motyw „${o.name}”.`);
  ui.focus = "own-new";
  rerender();
}

/** Pełny kod koloru (#RRGGBB albo RRGGBB). Krótkie zapisy (#abc) przyjmujemy dopiero po wyjściu z pola. */
const fullHex = (v) => (/^#?[0-9a-f]{6}$/i.test(String(v).trim()) ? normalizeHex(v) : null);

/**
 * Edytor własnego motywu: pięć kolorów, krój pisma i ozdoba slajdu, z podglądem na żywo.
 * Czytelność sprawdzają te same reguły co gotowe motywy. Gdy coś nie przechodzi, edytor mówi co
 * i proponuje poprawkę, ale niczego nie zmienia sam: decyzja należy do nauczyciela.
 */
function ownThemeEditor(ed) {
  const d = ed.theme;
  const takenNames = [...THEMES.map((t) => t.name), ...state.settings.ownThemes.filter((t) => t.id !== d.id).map((t) => t.name)];

  // Podgląd i uwagi odświeżają się w miejscu, bez przebudowy strony, żeby okno wyboru koloru nie znikało.
  const preview = h("div", { class: "own-preview" });
  const problemsBox = h("div", { class: "own-problems" });
  const colorRows = {};
  const refresh = () => {
    const t = ownToTheme({ ...d, name: d.name.trim() || "Tytuł lekcji" });
    preview.replaceChildren(
      h("p", { class: "own-preview-label" }, "Podgląd"),
      coverView({ title: d.name.trim() || "Tytuł lekcji", form: { subject: "Przedmiot", level: "klasa" } }, { theme: t }),
      slideView({ title: "Slajd z treścią", bullets: ["Zwykły tekst na tle", "Tytuł i ozdoba w kolorach motywu"] }, { theme: t, footer: d.name.trim() || "Tytuł lekcji", number: 2 }),
    );
    const problems = ownThemeProblems(d.base);
    const fix = problems.length ? proposeFix(d.base) : null;
    for (const k of BASE_KEYS) colorRows[k]?.classList.toggle("is-flagged", problems.some((p) => p.key === k));
    problemsBox.replaceChildren(
      problems.length
        ? notice(
            "warn",
            "Te kolory byłyby słabo czytelne, więc motywu nie da się jeszcze zapisać.",
            h(
              "div",
              { class: "stack-tight" },
              h("ul", null, problems.map((p) => h("li", null, p.text))),
              fix
                ? h(
                    "div",
                    { class: "stack-tight" },
                    h("p", null, "Propozycja: te same odcienie, tylko inna jasność."),
                    h(
                      "ul",
                      { class: "fix-list" },
                      BASE_KEYS.filter((k) => fix[k] !== d.base[k]).map((k) => h("li", null, `${BASE_LABELS[k].label}: `, chip(d.base[k]), ` ${d.base[k]} → `, chip(fix[k]), ` ${fix[k]}`)),
                    ),
                    btn(
                      "Użyj propozycji",
                      () => {
                        d.base = { ...fix };
                        announce("Wstawiono proponowane kolory. Motyw jest teraz czytelny.");
                        ui.focus = "own-save";
                        rerender();
                      },
                      { fk: "own-fix" },
                    ),
                  )
                : null,
            ),
          )
        : notice("ok", "Kolory są czytelne.", "Ten motyw przechodzi te same próby kontrastu co gotowe motywy."),
    );
  };

  const colorField = (k) => {
    const { label, hint } = BASE_LABELS[k];
    const picker = h("input", { type: "color", class: "color-input", value: d.base[k].toLowerCase(), "data-fk": `own-c-${k}`, "aria-label": label, "aria-describedby": `own-c-${k}-hint` });
    const text = h("input", { type: "text", class: "hex-input", value: d.base[k], maxlength: "7", spellcheck: "false", "data-fk": `own-hex-${k}`, "aria-label": `${label}, kod koloru` });
    // Bez zmiany koloru nic się nie odświeża: inaczej wyjście z pola (zdarzenie change) przebudowałoby
    // przycisk „Użyj propozycji” w chwili kliknięcia i kliknięcie by przepadło.
    const set = (hex) => {
      if (d.base[k] === hex) return;
      d.base[k] = hex;
      refresh();
    };
    picker.addEventListener("input", () => {
      const hex = normalizeHex(picker.value);
      if (!hex) return;
      text.value = hex;
      text.removeAttribute("aria-invalid");
      set(hex);
    });
    text.addEventListener("input", () => {
      const hex = fullHex(text.value);
      if (hex) {
        picker.value = hex.toLowerCase();
        text.removeAttribute("aria-invalid");
        set(hex);
      }
    });
    text.addEventListener("change", () => {
      const hex = normalizeHex(text.value);
      if (hex) {
        text.value = hex;
        picker.value = hex.toLowerCase();
        text.removeAttribute("aria-invalid");
        set(hex);
      } else text.setAttribute("aria-invalid", "true");
    });
    const row = h(
      "div",
      { class: "color-row" },
      picker,
      h("div", { class: "color-label" }, h("span", { class: "label" }, label), h("span", { class: "flag" }, " do poprawy"), h("span", { class: "hint", id: `own-c-${k}-hint` }, hint)),
      text,
    );
    colorRows[k] = row;
    return row;
  };

  const saveTheme = () => {
    const name = d.name.trim();
    const nameError = !name
      ? "Nadaj motywowi nazwę, żeby dało się go znaleźć na liście."
      : takenNames.some((n) => n.toLocaleLowerCase("pl") === name.toLocaleLowerCase("pl"))
        ? "Motyw o tej nazwie już jest. Wybierz inną nazwę."
        : "";
    ed.errors = { name: nameError };
    if (nameError) {
      ui.focus = "own-name";
      return rerender();
    }
    if (ownThemeProblems(d.base).length) {
      announce("Motywu nie da się zapisać: kolory są słabo czytelne. Propozycja poprawki jest pod podglądem.");
      ui.focus = $("[data-fk='own-fix']") ? "own-fix" : "own-c-ink";
      return rerender();
    }
    const theme = { ...d, name };
    const list = state.settings.ownThemes;
    const exists = list.some((x) => x.id === theme.id);
    state.settings.ownThemes = exists ? list.map((x) => (x.id === theme.id ? theme : x)) : [...list, theme];
    ui.ownEdit = null;
    flushSettings();
    announce(exists ? `Zapisano zmiany w motywie „${name}”.` : `Zapisano motyw „${name}”. Wybierzesz go wyżej jako motyw na start albo przy prezentacji.`);
    ui.focus = `own-edit-${theme.id}`;
    rerender();
  };

  const radioRow = (legend, values, labels, key, fk, sample) =>
    h(
      "fieldset",
      { class: "choice-group" },
      h("legend", null, legend),
      h(
        "div",
        { class: "choices" },
        values.map((v) =>
          h(
            "label",
            { class: "choice" },
            h("input", {
              type: "radio",
              name: fk,
              value: v,
              checked: d[key] === v,
              "data-fk": `${fk}-${v}`,
              onChange: () => {
                d[key] = v;
                rerender();
              },
            }),
            sample ? h("span", { class: "font-sample", style: { "font-family": CSS_FONT[v] }, "aria-hidden": "true" }, "Aa") : null,
            h("span", null, labels[v]),
          ),
        ),
      ),
    );

  const usedBy = ed.isNew ? 0 : themeUsage(d.id);
  const root = h(
    "section",
    { class: "own-editor", "aria-labelledby": "own-editor-title" },
    h("h4", { id: "own-editor-title" }, ed.isNew ? "Nowy własny motyw" : `Zmiana motywu „${state.settings.ownThemes.find((x) => x.id === d.id)?.name || d.name}”`),
    h("p", { class: "muted" }, "Wybierasz pięć kolorów, krój pisma i ozdobę slajdu. Resztę dobiera aplikacja i sprawdza czytelność tak samo jak w gotowych motywach."),
    preview,
    h(
      "div",
      { class: "own-fields" },
      h(
        "div",
        { class: "grid-2" },
        field(
          "Nazwa motywu",
          h("input", {
            type: "text",
            value: d.name,
            maxlength: String(MAX_THEME_NAME),
            placeholder: "np. Barwy szkoły",
            "data-fk": "own-name",
            onInput: (e) => {
              d.name = e.target.value;
              refresh();
            },
          }),
          { error: ed.errors?.name },
        ),
        field(
          "Weź kolory z gotowego motywu",
          h(
            "select",
            {
              "data-fk": "own-from",
              onChange: (e) => {
                const t = THEMES.find((x) => x.id === e.target.value);
                if (!t) return;
                Object.assign(d, { base: baseOf(t), font: t.font, deco: t.deco });
                announce(`Wstawiono kolory motywu ${t.name}.`);
                rerender();
              },
            },
            h("option", { value: "" }, "wybierz, żeby zacząć od jego kolorów…"),
            THEMES.map((t) => h("option", { value: t.id }, t.name)),
          ),
          { optional: true },
        ),
      ),
      h("div", { class: "color-rows" }, BASE_KEYS.map(colorField)),
      radioRow("Krój pisma slajdów", THEME_FONTS, FONT_LABELS, "font", "own-font", true),
      radioRow("Ozdoba slajdu z treścią", SLIDE_DECOS, DECO_LABELS, "deco", "own-deco", false),
    ),
    problemsBox,
    h(
      "div",
      { class: "actions" },
      btn("Zapisz motyw", saveTheme, { kind: "primary", fk: "own-save" }),
      btn(
        "Anuluj",
        () => {
          ui.ownEdit = null;
          ui.focus = "own-new";
          rerender();
        },
        { fk: "own-cancel" },
      ),
      usedBy ? h("span", { class: "muted small" }, `Zmiana obejmie też ${usedBy} ${plural(usedBy, "prezentację", "prezentacje", "prezentacji")} w tym motywie.`) : null,
    ),
  );
  refresh();
  return root;
}

const chip = (color) => h("span", { class: "chip", style: { background: color }, "aria-hidden": "true" });

/** Ustawienia zapisują się od razu (bez przycisku „Zapisz”), tak jak reszta strony. */
function flushSettings() {
  save();
  flush();
}
