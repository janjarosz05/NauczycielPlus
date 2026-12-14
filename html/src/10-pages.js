// Strony: start, listy dokumentów, ustawienia, pomoc.

function viewStart() {
  document.title = "Nauczyciel Plus";
  const s = state.settings;
  const create = (kind) => () => {
    let id;
    if (kind === "klasowki") {
      const e = newExam();
      state.exams.unshift(e);
      id = e.id;
    } else if (kind === "prezentacje") {
      const p = newPresentation();
      state.presentations.unshift(p);
      id = p.id;
    } else {
      const r = newResearch();
      state.research.unshift(r);
      id = r.id;
    }
    save();
    location.hash = `#/${kind}/${id}`;
  };
  const last = state.last;
  const lastExists = last && /^#\/(klasowki|prezentacje|research)\/(\w+)$/.test(last.route) && findDoc(last.route);
  return h(
    "div",
    { class: "page" },
    pageHeader("Dzień dobry", "AI przygotowuje szkic. Ty decydujesz, co trafi do uczniów."),
    lastExists
      ? h(
          "section",
          { class: "resume", "aria-labelledby": "resume-heading" },
          h("h2", { id: "resume-heading" }, "Wróć do ostatniej pracy"),
          h("p", null, h("strong", null, last.label)),
          h("p", { class: "muted" }, `Tu skończyłeś/-aś: ${last.spot}. (${dateShort(last.at)})`),
          h("a", { class: "btn btn-primary", href: last.route, "data-fk": "resume" }, "Wróć"),
        )
      : null,
    aiMode() === "demo"
      ? notice("info", "Tryb próbny", "AI jest udawane: możesz obejrzeć całą aplikację bez klucza i bez kosztów. Prawdziwe AI włączysz, dodając klucz OpenAI w Ustawieniach.", [h("a", { class: "btn btn-secondary", href: "#/ustawienia" }, "Dodaj klucz")])
      : null,
    !s.introDismissed
      ? h(
          "section",
          { class: "intro", "aria-labelledby": "intro-heading" },
          h("h2", { id: "intro-heading" }, "Zanim zaczniesz: AI się myli"),
          h(
            "ul",
            null,
            h("li", null, "AI potrafi pewnym tonem napisać nieprawdę. Każdą propozycję czytasz i akceptujesz sam."),
            h("li", null, "Na wydruk i do pokazu trafia tylko to, co zaakceptujesz albo poprawisz."),
            h("li", null, "Nie wpisuj danych uczniów. Wszystko zapisuje się tylko w tej przeglądarce."),
          ),
          btn(
            "Rozumiem, nie pokazuj więcej",
            () => {
              s.introDismissed = true;
              save();
              ui.focus = "page-title";
              rerender();
            },
            { fk: "intro-ok" },
          ),
        )
      : null,
    h(
      "section",
      { class: "stack", "aria-labelledby": "new-heading" },
      h("h2", { id: "new-heading" }, "Co przygotowujemy?"),
      h(
        "ul",
        { class: "tiles" },
        h("li", null, h("button", { type: "button", class: "tile", "data-fk": "new-exam", onClick: create("klasowki") }, h("span", { class: "tile-title" }, "Nowa klasówka"), h("span", { class: "tile-text" }, "Plan, zadania z kluczem, wydruk A4."))),
        h("li", null, h("button", { type: "button", class: "tile", "data-fk": "new-pres", onClick: create("prezentacje") }, h("span", { class: "tile-title" }, "Nowa prezentacja"), h("span", { class: "tile-text" }, "Konspekt, slajdy, pokaz i PDF."))),
        h("li", null, h("button", { type: "button", class: "tile", "data-fk": "new-research", onClick: create("research") }, h("span", { class: "tile-title" }, "Nowy research"), h("span", { class: "tile-text" }, "Streszczenie ze źródłami do sprawdzenia."))),
      ),
    ),
  );
}

function findDoc(route) {
  const m = /^#\/(klasowki|prezentacje|research)\/(\w+)$/.exec(route);
  if (!m) return null;
  const list = { klasowki: state.exams, prezentacje: state.presentations, research: state.research }[m[1]];
  return list.find((d) => d.id === m[2]) || null;
}

function docListView({ title, lead, items, route, newLabel, create, describe, titleOf, remove }) {
  return h(
    "div",
    { class: "page" },
    pageHeader(
      title,
      lead,
      btn(
        newLabel,
        () => {
          location.hash = `#/${route}/${create()}`;
        },
        { kind: "primary", fk: "new-doc", icon: "+" },
      ),
    ),
    items.length
      ? h(
          "ul",
          { class: "doc-list" },
          items
            .slice()
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((d) =>
              h(
                "li",
                null,
                h("div", null, h("a", { href: `#/${route}/${d.id}`, "data-fk": `doc-${d.id}` }, titleOf(d)), h("p", { class: "muted small" }, `${describe(d)} · zmiana: ${dateShort(d.updatedAt)}`)),
                btn(
                  "Usuń",
                  async () => {
                    if (!(await confirmDialog(`Usunąć „${titleOf(d)}”?`, "Usuń na zawsze", { detail: "Tego nie da się cofnąć. Jeśli chcesz, najpierw pobierz kopię zapasową w Ustawieniach." }))) return;
                    remove(d);
                    save();
                    announce(`Usunięto „${titleOf(d)}”.`);
                    ui.focus = "new-doc";
                    rerender();
                  },
                  { kind: "small-danger", fk: `del-${d.id}`, "aria-label": `Usuń „${titleOf(d)}”` },
                ),
              ),
            ),
        )
      : h("div", { class: "empty" }, h("p", null, "Nic tu jeszcze nie ma."), h("p", { class: "muted" }, `Kliknij „${newLabel}”, opisz, czego potrzebujesz, a AI przygotuje propozycję do przejrzenia.`)),
  );
}

function viewNotFound(msg) {
  document.title = "Nie znaleziono · Nauczyciel Plus";
  return h("div", { class: "page" }, pageHeader("Nie znaleziono", msg || "Nie ma takiej strony."), h("a", { class: "btn btn-primary", href: "#/" }, "Wróć na start"));
}

// ---------------------------------------------------------------------------------------------
// Ustawienia

function viewSettings() {
  document.title = "Ustawienia · Nauczyciel Plus";
  const s = state.settings;
  const keyNow = keyStore.get();
  const masked = keyNow ? `${keyNow.slice(0, 3)}…${keyNow.slice(-4)}` : "";
  const keyBuf = (ui.keyBuf ||= { value: "", remember: keyStore.remembered(), visible: false });
  const kc = ui.keyCheck;
  const scaleErr = scaleProblems(s.gradeScale);
  const today = state.usage.byDay[todayKey()] || 0;

  const saveKey = () => {
    const v = keyBuf.value.trim();
    if (!v) {
      ui.keyCheck = { kind: "error", text: "Wklej klucz do pola." };
      ui.focus = "key-input";
      return rerender();
    }
    if (!/^sk-[\w-]{10,}$/.test(v)) {
      ui.keyCheck = { kind: "error", text: "To nie wygląda na klucz OpenAI. Klucz zaczyna się od „sk-” i nie ma spacji." };
      ui.focus = "key-input";
      return rerender();
    }
    keyStore.set(v, keyBuf.remember);
    keyBuf.value = "";
    ui.keyCheck = { kind: "ok", text: keyBuf.remember ? "Klucz zapisany na tym urządzeniu." : "Klucz zapisany do zamknięcia tej karty przeglądarki." };
    announce(ui.keyCheck.text);
    ui.focus = "key-check";
    rerender();
  };

  const runCheck = async () => {
    ui.keyCheck = { kind: "info", text: "Sprawdzam połączenie z OpenAI…" };
    rerender();
    try {
      const r = await checkKey();
      ui.keyCheck = r.hasModel
        ? { kind: "ok", text: `Klucz działa. Model ${currentModel().id} jest dostępny.` }
        : { kind: "warn", text: `Klucz działa, ale modelu ${currentModel().id} nie ma na liście Twojego konta (${r.count} modeli). Wybierz inny model poniżej.` };
    } catch (e) {
      ui.keyCheck = { kind: "error", text: e.message };
    }
    announce(ui.keyCheck.text);
    ui.focus = "key-check";
    rerender();
  };

  return h(
    "div",
    { class: "page page-narrow" },
    pageHeader("Ustawienia", "Wszystko zapisuje się tylko w tej przeglądarce."),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-key" },
      h("h2", { id: "s-key" }, "Połączenie z OpenAI"),
      h("p", null, "Bez klucza działa tryb próbny (AI udawane). Z kluczem strona łączy się prosto z OpenAI: Ty płacisz OpenAI za użycie, zwykle ułamki centa za klasówkę."),
      keyNow ? notice("ok", `Klucz zapisany: ${masked}`, keyStore.remembered() ? "Zapamiętany na tym urządzeniu." : "Do zamknięcia tej karty przeglądarki.") : null,
      field(
        keyNow ? "Nowy klucz API (zastąpi obecny)" : "Klucz API OpenAI",
        h("input", {
          type: keyBuf.visible ? "text" : "password",
          value: keyBuf.value,
          autocomplete: "off",
          spellcheck: "false",
          "data-fk": "key-input",
          placeholder: "sk-…",
          onInput: (e) => (keyBuf.value = e.target.value),
          onKeydown: (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              saveKey();
            }
          },
        }),
        { hint: "Wklej klucz z panelu OpenAI. Nie pokazujemy go nikomu i nie wysyłamy nigdzie poza OpenAI." },
      ),
      h(
        "label",
        { class: "switch" },
        h("input", { type: "checkbox", checked: keyBuf.remember, "data-fk": "key-remember", onChange: (e) => (keyBuf.remember = e.target.checked) }),
        h("span", null, "Zapamiętaj na tym urządzeniu (nie zaznaczaj na wspólnym komputerze w szkole)"),
      ),
      h(
        "div",
        { class: "actions" },
        btn("Zapisz klucz", saveKey, { kind: "primary", fk: "key-save" }),
        btn(
          keyBuf.visible ? "Ukryj znaki" : "Pokaż znaki",
          () => {
            keyBuf.visible = !keyBuf.visible;
            ui.focus = "key-input";
            rerender();
          },
          { fk: "key-show" },
        ),
        keyNow ? btn("Sprawdź połączenie", runCheck, { fk: "key-check" }) : null,
        keyNow
          ? btn(
              "Usuń klucz",
              () => {
                keyStore.clear();
                ui.keyCheck = { kind: "info", text: "Klucz usunięty. Działa tryb próbny." };
                announce(ui.keyCheck.text);
                ui.focus = "key-input";
                rerender();
              },
              { kind: "quiet-danger", fk: "key-clear" },
            )
          : null,
      ),
      kc ? h("p", { class: `status status-${kc.kind}`, role: kc.kind === "error" ? "alert" : null }, kc.text) : null,
      h(
        "details",
        { class: "disclosure", "data-fk": "key-howto" },
        h("summary", null, "Jak bezpiecznie zdobyć klucz (5 minut)"),
        h(
          "ol",
          { class: "howto" },
          h("li", null, "Zaloguj się na ", h("a", { href: "https://platform.openai.com/api-keys", target: "_blank", rel: "noopener noreferrer" }, "platform.openai.com"), " i doładuj konto (np. 5 USD)."),
          h("li", null, "Utwórz osobny projekt, np. „Nauczyciel Plus”, i ustaw mu twardy limit miesięczny (np. 5 USD). Po przekroczeniu OpenAI po prostu odmówi, zamiast naliczać dalej."),
          h("li", null, "W tym projekcie utwórz klucz API. Jeśli panel pozwala, ustaw datę wygaśnięcia i ogranicz uprawnienia."),
          h("li", null, "Skopiuj klucz (zaczyna się od „sk-”) i wklej go tutaj. Nie używaj go w innych narzędziach."),
          h("li", null, "Gdy zgubisz komputer albo ktoś zobaczy klucz: usuń go w panelu OpenAI i zrób nowy."),
        ),
        h("p", { class: "hint" }, "Nazwy przycisków w panelu OpenAI mogą się trochę różnić."),
      ),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-model" },
      h("h2", { id: "s-model" }, "Model AI"),
      radioGroup("Który model ma pisać?", s, "model", [...CONFIG.models.map((m) => [m.id, `${m.label} (${m.id})`, m.hint]), ["inny", "Inny model", "Wpisz nazwę modelu z Twojego konta OpenAI."]], {
        fk: "model",
        onValue: () => {
          ui.keyCheck = null;
          rerender();
        },
      }),
      s.model === "inny" ? field("Nazwa modelu", bindInput(s, "customModel", { "data-fk": "custom-model", placeholder: "np. gpt-5.4-mini", onValue: () => updateModeBadge() }), { hint: "Dla innego modelu aplikacja nie liczy kosztów." }) : null,
      h("p", { class: "muted small" }, `Wydano w tej przeglądarce: dziś ${usd(today)}, łącznie ${usd(state.usage.total)}. To szacunek z liczby tokenów; dokładny rachunek jest w panelu OpenAI.`),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-profile" },
      h("h2", { id: "s-profile" }, "Twój profil"),
      h("p", { class: "muted" }, "Te dane wypełniają formularze i trafiają do AI jako kontekst."),
      h("div", { class: "grid-2" }, field("Przedmiot", bindInput(s, "subject", { "data-fk": "p-subject" })), field("Klasa / poziom", bindInput(s, "level", { "data-fk": "p-level", placeholder: "np. klasy 4–6 SP" }))),
      field("Styl pisania AI", bindSelect(s, "style", Object.entries(STYLES), { "data-fk": "p-style" })),
      field("Stałe wskazówki dla AI", bindTextarea(s, "notes", { "data-fk": "p-notes", placeholder: "np. unikaj pytań podchwytliwych, używaj przykładów z życia" }), { optional: true }),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-scale" },
      h("h2", { id: "s-scale" }, "Skala ocen"),
      h("p", { class: "muted" }, "Progi procentowe ze statutu Twojej szkoły. Aplikacja przelicza je na punkty w kluczu odpowiedzi."),
      h(
        "table",
        { class: "scale-table" },
        h("thead", null, h("tr", null, h("th", { scope: "col" }, "Ocena"), h("th", { scope: "col" }, "Od ilu %"))),
        h(
          "tbody",
          null,
          s.gradeScale.map((g, i) =>
            h(
              "tr",
              null,
              h("td", null, h("input", { type: "text", value: g.label, "aria-label": `Nazwa oceny ${i + 1}`, "data-fk": `g-label-${i}`, onInput: (e) => ((g.label = e.target.value), save()) })),
              h(
                "td",
                null,
                h("input", {
                  type: "number",
                  min: "0",
                  max: "100",
                  value: g.from,
                  "aria-label": `Próg oceny ${g.label || i + 1} w procentach`,
                  "data-fk": `g-from-${i}`,
                  disabled: i === 0,
                  onChange: (e) => {
                    g.from = Number(e.target.value);
                    save();
                    rerender();
                  },
                }),
              ),
            ),
          ),
        ),
      ),
      scaleErr.length ? notice("error", "Skala ma błędy i nie trafi do klucza", h("ul", null, scaleErr.map((x) => h("li", null, x)))) : null,
      btn(
        "Przywróć przykładową skalę",
        () => {
          s.gradeScale = clone(DEFAULT_GRADE_SCALE);
          save();
          rerender();
        },
        { kind: "small", fk: "scale-reset" },
      ),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-materials" },
      h("h2", { id: "s-materials" }, "Wygląd materiałów"),
      h("p", { class: "muted" }, "Na start dla nowych materiałów. Przy każdej prezentacji i klasówce możesz wybrać inny wygląd; ten wybór zostaje tylko przy niej. Wygląd nigdy nie zmienia treści."),
      themePicker({
        legend: "Motyw prezentacji na start",
        value: s.slideTheme,
        fk: "set-theme",
        onPick: (id) => {
          s.slideTheme = id;
          save();
          announce(`Motyw na start: ${findTheme(id)?.name}.`);
          rerender();
        },
      }),
      ownThemesSection(),
      sheetStylePicker({
        legend: "Styl wydruku klasówki na start",
        value: s.sheetStyle,
        fk: "set-sheet",
        note: "Arkusz ucznia drukuje się na czarno-biało, więc style różnią się układem: pismem, marginesami i miejscem na odpowiedź.",
        onPick: (id) => {
          s.sheetStyle = id;
          save();
          announce(`Styl arkusza na start: ${findSheetStyle(id).name}.`);
          rerender();
        },
      }),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-look" },
      h("h2", { id: "s-look" }, "Czytelność i wygląd aplikacji"),
      radioGroup(
        "Rozmiar tekstu",
        s,
        "textSize",
        [
          ["100", "Standardowy"],
          ["112", "Większy"],
          ["125", "Duży"],
          ["150", "Bardzo duży"],
        ],
        { fk: "look-size", onValue: () => (applyLook(), rerender()) },
      ),
      radioGroup(
        "Odstępy między wierszami",
        s,
        "lineHeight",
        [
          ["normal", "Zwykłe"],
          ["loose", "Większe"],
        ],
        { fk: "look-lh", onValue: () => (applyLook(), rerender()) },
      ),
      radioGroup(
        "Kolory",
        s,
        "theme",
        [
          ["system", "Jak w systemie"],
          ["light", "Jasne"],
          ["cream", "Kremowe tło"],
          ["dark", "Ciemne"],
        ],
        { fk: "look-theme", onValue: () => (applyLook(), rerender()) },
      ),
      h(
        "label",
        { class: "switch" },
        h("input", { type: "checkbox", checked: s.reduceMotion, "data-fk": "look-motion", onChange: (e) => ((s.reduceMotion = e.target.checked), save(), applyLook()) }),
        h("span", null, "Wyłącz animacje"),
      ),
      h(
        "label",
        { class: "switch" },
        h("input", { type: "checkbox", checked: s.hideKeyByDefault, "data-fk": "look-hidekey", onChange: (e) => ((s.hideKeyByDefault = e.target.checked), save()) }),
        h("span", null, "W nowych klasówkach ukrywaj klucz („rozwiąż sam, potem porównaj”)"),
      ),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-data" },
      h("h2", { id: "s-data" }, "Dane w tej przeglądarce"),
      h("p", null, `Klasówki: ${state.exams.length}, prezentacje: ${state.presentations.length}, research: ${state.research.length}. Kopia zapasowa nie zawiera klucza API.`),
      h(
        "div",
        { class: "actions" },
        btn(
          "Pobierz kopię zapasową",
          () => {
            flush();
            downloadFile(`nauczyciel-plus-kopia-${todayKey()}.json`, JSON.stringify(state, null, 1));
          },
          { fk: "backup-save", icon: "⤓" },
        ),
        h(
          "label",
          { class: "btn btn-secondary file-btn" },
          "Wczytaj kopię…",
          h("input", {
            type: "file",
            accept: "application/json,.json",
            class: "sr-only",
            "data-fk": "backup-load",
            onChange: async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              let data;
              try {
                data = JSON.parse(await file.text());
              } catch {
                ui.keyCheck = null;
                announceError("To nie jest plik kopii Nauczyciel Plus.");
                return;
              }
              if (!(await confirmDialog("Zastąpić obecne dane kopią z pliku?", "Wczytaj kopię", { detail: "Obecne klasówki, prezentacje i research zostaną zastąpione." }))) return;
              state = reviveState(data);
              flush();
              applyLook();
              announce("Wczytano kopię zapasową.");
              rerender();
            },
          }),
        ),
        btn(
          "Usuń wszystkie dane",
          async () => {
            if (!(await confirmDialog("Usunąć wszystkie dane z tej przeglądarki?", "Usuń wszystko", { detail: "Znikną klasówki, prezentacje, research, ustawienia i klucz API. Tego nie da się cofnąć." }))) return;
            keyStore.clear();
            state = freshState();
            flush();
            applyLook();
            announce("Usunięto wszystkie dane.");
            location.hash = "#/";
          },
          { kind: "quiet-danger", fk: "wipe" },
        ),
      ),
    ),

    h(
      "section",
      { class: "settings-section", "aria-labelledby": "s-privacy" },
      h("h2", { id: "s-privacy" }, "Prywatność"),
      h(
        "ul",
        null,
        h("li", null, "Ta strona nie ma serwera. Twoje dokumenty leżą tylko w tej przeglądarce."),
        h("li", null, "Gdy używasz klucza, opis zadania idzie prosto z przeglądarki do OpenAI, na Twoim koncie. Wysyłamy store: false, więc OpenAI nie przechowuje rozmowy do dalszego użycia. Według OpenAI dane z API nie służą do trenowania modeli, a logi bezpieczeństwa są trzymane do 30 dni."),
        h("li", null, "Nie wpisuj danych uczniów: imion, ocen, informacji o zdrowiu. Przed wysłaniem ostrzegamy, gdy widzimy numer PESEL, e-mail albo telefon, ale nie wyłapiemy wszystkiego."),
      ),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// Pomoc

function viewHelp() {
  document.title = "Pomoc · Nauczyciel Plus";
  return h(
    "div",
    { class: "page page-narrow" },
    pageHeader("Pomoc", "Jak działa Nauczyciel Plus, w kilku punktach."),
    h(
      "section",
      { class: "settings-section" },
      h("h2", null, "Zasada"),
      h("p", null, "AI proponuje i wykonuje, Ty decydujesz. Każde zadanie, slajd i akapit to osobna karta. Na każdej wybierasz: Akceptuj, Edytuj, Wygeneruj ponownie (z powodem) albo Odrzuć. Każdą decyzję cofniesz przyciskiem Cofnij."),
      h("p", null, "Na wydruk, do pokazu i do notatki trafia tylko to, co zaakceptujesz albo poprawisz."),
    ),
    h(
      "section",
      { class: "settings-section" },
      h("h2", null, "Strażnik klucza"),
      h("p", null, "W zadaniach obliczeniowych i zamkniętych aplikacja sama liczy proste rachunki i równania liniowe i porównuje z kluczem. Gdy coś się nie zgadza, pokazuje uwagę „Do sprawdzenia”. Strażnik niczego nie zmienia: decyzja zostaje przy Tobie. Nie sprawdza faktów z historii czy biologii."),
    ),
    h(
      "section",
      { class: "settings-section" },
      h("h2", null, "Wygląd materiałów"),
      h("p", null, "Prezentacje mają 7 gotowych motywów (kolory, krój pisma, ozdoba slajdu). Możesz też ułożyć własny z pięciu kolorów, np. w barwach szkoły. Aplikacja sprawdza, czy tekst będzie czytelny, i gdy nie jest, proponuje poprawkę, ale to Ty ją przyjmujesz."),
      h("p", null, "Arkusz klasówki ma 5 stylów wydruku: klasyczny, oszczędny, duży druk, w kratkę i z ramkami. Klucz odpowiedzi wygląda zawsze tak samo."),
      h("p", null, "Wygląd na start ustawiasz w Ustawieniach, a przy każdej prezentacji i klasówce możesz wybrać inny. Wygląd nigdy nie zmienia treści."),
    ),
    h(
      "section",
      { class: "settings-section" },
      h("h2", null, "Klawiatura"),
      h("ul", null, h("li", null, "Tab i Shift+Tab: przejście między przyciskami."), h("li", null, "Enter lub spacja: wybór."), h("li", null, "W pokazie slajdów: ← → zmiana slajdu, Esc koniec.")),
    ),
    h(
      "section",
      { class: "settings-section" },
      h("h2", null, "Gdzie są moje dane?"),
      h("p", null, "W tej przeglądarce, na tym komputerze. Inna przeglądarka albo inny komputer ich nie widzi. Kopię zapasową pobierzesz w Ustawieniach."),
    ),
    h(
      "section",
      { class: "settings-section" },
      h("h2", null, "Ograniczenia tej wersji"),
      h(
        "ul",
        null,
        h("li", null, "Wydruk to PDF z przeglądarki; nie ma jeszcze plików Word ani PowerPoint (są w pełnej wersji aplikacji). Kroje Calibri, Georgia i Trebuchet MS widać tylko tam, gdzie są zainstalowane (Windows, macOS)."),
        h("li", null, "Nie ma jeszcze grup A/B ani filmików."),
        h("li", null, "AI może się mylić. Strażnik liczy tylko proste rachunki."),
      ),
      h("p", { class: "muted small" }, `Wersja: ${CONFIG.version}`),
    ),
  );
}
