/**
 * Udawane AI dla filmików: przewidywalne, szablonowe propozycje bez klucza API.
 * Prawdziwy model (krok 4) dostanie te same dane wejściowe i ma oddawać ten sam rodzaj wyniku:
 * scenariusz (lista scen) i kod sceny w języku scen.
 */
import { codeNumber, parseScene, printScene } from "../animation/code";
import { parseExpr } from "../animation/expr";
import { minReadingDuration, readingTempo } from "../animation/reading";
import { minDuration } from "../animation/render";
import { defaultDuration, LIMITS, SCENE_KINDS, type GraphPoint, type SceneContent, type SceneSpec, type Step } from "../animation/scene";
import type { SceneDraft, StoryboardDraft, TeacherProfile } from "../types";
import { STYLE_LABELS } from "../types";
import type { ProposeSceneInput, ProposeStoryboardInput, RejectionFeedback } from "./provider";

type Flavor = "math" | "history" | "general";

const PL: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
const plain = (s: string) => s.toLowerCase().replace(/[ąćęłńóśźż]/g, (c) => PL[c]);
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Bardzo zgrubnie: z jakiej dziedziny jest temat (żeby dobrać rodzaje scen). */
function flavor(topic: string, subject: string): Flavor {
  const t = plain(`${subject} ${topic}`);
  if (/(mat|fizyk|funkcj|rownan|wykres|liczb|ulam|procent|poteg|pierwiast|geometr|algebr|parabol)/.test(t)) return "math";
  if (/(histor|wos|wojn|powstan|rewoluc|dynast|bitw|krol|piast|jagiell|rozbior|wiek)/.test(t)) return "history";
  return "general";
}

const MIDDLE: Record<Flavor, StoryboardDraft[]> = {
  math: [
    { kind: "punkty", title: "Najważniejsze pojęcia", goal: "Uczniowie znają pojęcia potrzebne do zrozumienia tematu." },
    { kind: "wykres", title: "Jak to wygląda na wykresie?", goal: "Uczniowie odczytują z wykresu najważniejsze informacje." },
    { kind: "kroki", title: "Przykład krok po kroku", goal: "Uczniowie widzą pełne rozwiązanie z komentarzem do każdego kroku." },
    { kind: "pytanie", title: "Sprawdź się", goal: "Uczniowie samodzielnie odpowiadają na pytanie kontrolne." },
    { kind: "punkty", title: "Częste błędy", goal: "Uczniowie wiedzą, czego unikać i dlaczego." },
    { kind: "schemat", title: "Jak się do tego zabrać?", goal: "Uczniowie znają kolejność kroków w podobnych zadaniach." },
  ],
  history: [
    { kind: "punkty", title: "Najważniejsze pojęcia", goal: "Uczniowie znają pojęcia potrzebne do zrozumienia tematu." },
    { kind: "os-czasu", title: "Najważniejsze daty", goal: "Uczniowie układają wydarzenia we właściwej kolejności." },
    { kind: "schemat", title: "Przyczyny i skutki", goal: "Uczniowie łączą przyczyny ze skutkami." },
    { kind: "pytanie", title: "Sprawdź się", goal: "Uczniowie samodzielnie odpowiadają na pytanie kontrolne." },
    { kind: "punkty", title: "Co z tego wynika dla nas dzisiaj?", goal: "Uczniowie łączą wydarzenia z teraźniejszością." },
    { kind: "punkty", title: "Ciekawostka", goal: "Uczniowie zapamiętują temat dzięki ciekawemu szczegółowi." },
  ],
  general: [
    { kind: "punkty", title: "Najważniejsze pojęcia", goal: "Uczniowie znają pojęcia potrzebne do zrozumienia tematu." },
    { kind: "schemat", title: "Jak to działa? Krok po kroku", goal: "Uczniowie potrafią opisać przebieg zjawiska w kolejnych krokach." },
    { kind: "punkty", title: "Przykład z życia codziennego", goal: "Uczniowie łączą temat z własnym doświadczeniem." },
    { kind: "pytanie", title: "Sprawdź się", goal: "Uczniowie samodzielnie odpowiadają na pytanie kontrolne." },
    { kind: "punkty", title: "Częste błędy", goal: "Uczniowie wiedzą, czego unikać i dlaczego." },
    { kind: "os-czasu", title: "Jak to odkryto?", goal: "Uczniowie wiedzą, skąd wiemy to, co wiemy." },
  ],
};

export function mockStoryboard({ topic, count, profile }: ProposeStoryboardInput): StoryboardDraft[] {
  const t = capitalize(topic.trim() || "Temat lekcji");
  const n = Math.max(2, count);
  const middle = MIDDLE[flavor(topic, profile.subject)];
  const extra = Array.from({ length: Math.max(0, n - 2 - middle.length) }, (_, i) => ({
    kind: "punkty" as const,
    title: `Pogłębienie ${i + 1}`,
    goal: "Uczniowie poznają dodatkowy aspekt tematu.",
  }));
  return [
    { kind: "plansza", title: t, goal: "Uczniowie wiedzą, o czym jest filmik i po co go oglądają." },
    ...middle.slice(0, n - 2),
    ...extra,
    { kind: "punkty", title: "Podsumowanie", goal: "Uczniowie potrafią powtórzyć trzy najważniejsze wnioski." },
  ];
}

const pt = (x: number, y: number, label?: string): GraphPoint => ({ x, y, label });

interface GraphIdea {
  fn: string;
  x: [number, number];
  y?: [number, number];
  points: GraphPoint[];
  caption: string;
}

function graphIdeas(topic: string): GraphIdea[] {
  const t = plain(topic);
  if (/kwadrat|parabol/.test(t)) {
    return [
      { fn: "x^2 - 2x - 3", x: [-3, 5], points: [pt(-1, 0, "miejsce zerowe"), pt(3, 0, "miejsce zerowe"), pt(1, -4, "wierzchołek")], caption: "Parabola przecina oś x w dwóch miejscach zerowych." },
      { fn: "-x^2 + 4", x: [-4, 4], points: [pt(-2, 0, "miejsce zerowe"), pt(2, 0, "miejsce zerowe"), pt(0, 4, "wierzchołek")], caption: "Minus przed x² odwraca parabolę ramionami w dół." },
    ];
  }
  if (/sinus|cosinus|trygonometr/.test(t)) {
    return [
      { fn: "sin(x)", x: [-2 * Math.PI, 2 * Math.PI], y: [-1.5, 1.5], points: [pt(Math.PI / 2, 1, "maksimum"), pt(0, 0)], caption: "Sinus powtarza się co 2π." },
      { fn: "cos(x)", x: [-2 * Math.PI, 2 * Math.PI], y: [-1.5, 1.5], points: [pt(0, 1, "maksimum")], caption: "Cosinus to sinus przesunięty o π/2." },
      { fn: "sin(x°)", x: [0, 360], y: [-1.5, 1.5], points: [pt(90, 1, "maksimum"), pt(180, 0, "miejsce zerowe")], caption: "W stopniach: sinus ma maksimum przy 90°." },
    ];
  }
  if (/wykladn/.test(t)) {
    return [{ fn: "2^x", x: [-3, 4], points: [pt(0, 1, "przecięcie z osią y")], caption: "Każdy krok w prawo podwaja wartość." }];
  }
  return [
    { fn: "2x + 1", x: [-5, 5], points: [pt(0, 1, "przecięcie z osią y"), pt(-0.5, 0, "miejsce zerowe")], caption: "Gdy x rośnie o 1, y rośnie o 2." },
    { fn: "-x + 3", x: [-3, 6], points: [pt(0, 3, "przecięcie z osią y"), pt(3, 0, "miejsce zerowe")], caption: "Ujemny współczynnik: wykres opada." },
  ];
}

function stepIdeas(topic: string, kind: Flavor): { steps: Step[]; caption: string }[] {
  if (kind !== "math") {
    return [
      {
        steps: [
          { text: "Przeczytaj uważnie polecenie", note: "podkreśl, o co pytają" },
          { text: "Wypisz, co już wiesz", note: "dane i pojęcia" },
          { text: "Zaplanuj kolejne kroki" },
          { text: "Sprawdź odpowiedź", note: "czy odpowiada na pytanie?" },
        ],
        caption: `Ten sposób działa przy wielu zadaniach z tematu „${topic}”.`,
      },
    ];
  }
  if (/kwadrat|parabol/.test(plain(topic))) {
    return [
      {
        steps: [
          { text: "x² − 2x − 3 = 0", note: "a = 1, b = −2, c = −3" },
          { text: "Δ = b² − 4ac = 4 + 12 = 16" },
          { text: "√Δ = 4" },
          { text: "x₁ = (2 − 4) : 2 = −1" },
          { text: "x₂ = (2 + 4) : 2 = 3" },
        ],
        caption: "Dwa miejsca zerowe, bo Δ > 0.",
      },
    ];
  }
  return [
    {
      steps: [
        { text: "2x + 3 = 11" },
        { text: "2x = 11 − 3", note: "odejmuję 3 od obu stron" },
        { text: "2x = 8" },
        { text: "x = 4", note: "dzielę obie strony przez 2" },
      ],
      caption: "Sprawdzenie: 2 · 4 + 3 = 11.",
    },
    {
      steps: [
        { text: "3x − 5 = 10" },
        { text: "3x = 15", note: "dodaję 5 do obu stron" },
        { text: "x = 5", note: "dzielę obie strony przez 3" },
      ],
      caption: "Sprawdzenie: 3 · 5 − 5 = 10.",
    },
  ];
}

function content(input: ProposeSceneInput, variant: number, kind: Flavor): SceneContent {
  const { item, topic, profile } = input;
  const t = capitalize(topic.trim() || "Temat lekcji");
  const pick = <T,>(list: T[]) => list[variant % list.length];
  switch (item.kind) {
    case "plansza":
      return {
        kind: "plansza",
        title: item.title || t,
        subtitle: [profile.subject, profile.level].filter(Boolean).join(" · ") || "Krótki filmik do lekcji",
      };
    case "punkty": {
      const title = item.title || t;
      const p = plain(title);
      const sets = /podsumow/.test(p)
        ? [
            [`${t}: najważniejsza myśl w jednym zdaniu`, "Co warto zapamiętać na sprawdzian", "Gdzie spotkasz to poza szkołą"],
            ["Trzy rzeczy, które już umiesz", "Jedna rzecz, którą warto powtórzyć", "Pytanie, z którym zostajesz"],
          ]
        : /bled/.test(p)
          ? [
              ["Mylenie podobnych pojęć", "Pomijanie ważnego kroku", "Wnioski bez sprawdzenia"],
              ["Zbyt szybkie liczenie w pamięci", "Brak jednostek albo opisu", "Odpowiedź nie na to pytanie"],
            ]
          : /przyklad/.test(p)
            ? [
                [`Gdzie w domu widać „${topic}”?`, "Co by się stało, gdyby tego zabrakło?", "Jak to sprawdzić samemu?"],
                [`„${t}” w kuchni`, `„${t}” na spacerze`, `„${t}” w telefonie`],
              ]
            : [
                [`Czym jest „${topic}”: krótka definicja`, "Drugie ważne pojęcie i jego znaczenie", "Jak te pojęcia łączą się ze sobą"],
                [`„${t}” w jednym zdaniu`, "Słowo, które trzeba znać", "Przykład, który wszystko wyjaśnia"],
              ];
      const captions = /podsumow/.test(p)
        ? ["Zapisz te trzy zdania w zeszycie.", "Który punkt był dla Ciebie nowy?"]
        : ["Zatrzymaj filmik, jeśli któreś pojęcie jest nowe.", "Spróbuj powiedzieć to własnymi słowami."];
      return { kind: "punkty", title, items: pick(sets), caption: pick(captions) };
    }
    case "kroki": {
      const idea = pick(stepIdeas(topic, kind));
      return { kind: "kroki", title: item.title, steps: idea.steps, caption: idea.caption };
    }
    case "wykres": {
      const idea = pick(graphIdeas(topic));
      return { kind: "wykres", title: item.title || undefined, fn: idea.fn, x: idea.x, y: idea.y, points: idea.points, caption: idea.caption };
    }
    case "schemat": {
      // Udawane AI patrzy przynajmniej na tytuł sceny, który nadał nauczyciel.
      const p = plain(item.title);
      const items = /(wykres|narysow|rysow)/.test(p)
        ? ["Wybierz kilka wartości x", "Policz y dla każdego x", "Zaznacz punkty w układzie", "Połącz punkty linią"]
        : /(rozwiaz|zadani|sposob|zabrac)/.test(p)
          ? ["Przeczytaj i wypisz dane", "Wybierz sposób", "Policz krok po kroku", "Sprawdź wynik"]
          : kind === "history"
            ? ["Przyczyny", "Wybuch", "Przebieg", "Skutki"]
            : pick([
                ["Co jest potrzebne na początku?", `${t}: co się dzieje`, "Co powstaje na końcu?", "Do czego to służy?"],
                ["Warunki początkowe", "Najważniejszy etap", "Wynik", "Znaczenie w przyrodzie i w życiu"],
              ]);
      return { kind: "schemat", title: item.title, items, caption: "Strzałki pokazują, co z czego wynika." };
    }
    case "os-czasu":
      return {
        kind: "os-czasu",
        title: item.title,
        events: [
          { date: "I etap", label: "Tło i przyczyny" },
          { date: "II etap", label: "Pierwsze wydarzenia" },
          { date: "III etap", label: "Przełom" },
          { date: "IV etap", label: "Skutki" },
        ],
      };
    case "pytanie": {
      if (kind === "math") {
        const answer = variant % 4;
        const opts = ["3", "5", "7", "8"];
        opts.splice(answer, 0, "4");
        return { kind: "pytanie", question: "Ile wynosi x w równaniu 2x + 3 = 11?", options: opts.slice(0, 4), answer, caption: "Pomyśl, zanim zobaczysz odpowiedź." };
      }
      const good = `Definicja pojęcia „${topic}”`;
      const others = ["Częsty błąd uczniów", "Pojęcie z innego działu"];
      const answer = variant % 3;
      const options = [...others];
      options.splice(answer, 0, good);
      return { kind: "pytanie", question: `Które zdanie najlepiej opisuje „${topic}”?`, options, answer, caption: "Pomyśl, zanim zobaczysz odpowiedź." };
    }
  }
}

const WHY: Record<SceneSpec["kind"], string> = {
  plansza: "otwiera filmik i mówi uczniom, o czym będzie",
  punkty: "punkty pojawiają się po kolei, więc uczeń nie dostaje wszystkiego naraz",
  kroki: "każdy krok ma komentarz, a wynik jest wyróżniony na końcu",
  wykres: "wykres rysuje się na oczach ucznia, a ważne punkty pojawiają się po kolei",
  schemat: "strzałki pokazują kolejność i zależności",
  "os-czasu": "daty pojawiają się w kolejności, w jakiej się wydarzyły",
  pytanie: "jest chwila do namysłu, a odpowiedź pojawia się dopiero potem",
};

function profileNote(profile: TeacherProfile) {
  return `styl: ${STYLE_LABELS[profile.style].toLowerCase()}, poziom: ${profile.level || "dowolny poziom"}`;
}

/** Scena od udawanego AI. `variant` zmienia się po każdym odrzuceniu, żeby nowa propozycja była inna. */
export function mockScene(input: ProposeSceneInput, variant: number): SceneDraft {
  const kind = flavor(input.topic, input.profile.subject);
  const base = content(input, variant, kind);
  // Powód ostatniego odrzucenia przez nauczyciela. Uwagi automatycznej kontroli obsługuje mockSceneFix.
  const reason = input.rejected?.findLast((x) => !x.auto)?.reason ?? "";
  const r = plain(reason);
  let spec: SceneContent = base;
  let tweak = "";
  if (/(mniej|za duzo|przelad|tlok)/.test(r)) {
    if ((spec.kind === "punkty" && spec.items.length > 1) || (spec.kind === "schemat" && spec.items.length > 2)) {
      spec = { ...spec, items: spec.items.slice(0, -1) };
      tweak += " Usuwam jeden punkt.";
    } else if (spec.kind === "kroki" && spec.steps.length > 1) {
      spec = { ...spec, steps: spec.steps.slice(0, -1) };
      tweak += " Usuwam jeden krok.";
    }
  }
  // Czas: nigdy krócej, niż potrzebuje animacja (tak samo pilnuje tego parser), a czas domyślny
  // dobrany jest do liczby słów. Skracając, udawane AI nie schodzi poniżej tempa, przy którym edytor ostrzega.
  const min = minDuration(spec);
  let duration = Math.max(min, defaultDuration(spec));
  if (/(krot|kroc|szybc|za dlug)/.test(r)) {
    const floor = Math.max(min, minReadingDuration(spec));
    const shorter = Math.min(duration, Math.max(floor, Math.round(duration * 0.7 * 2) / 2));
    tweak +=
      shorter < duration
        ? " Skracam scenę."
        : ` Krócej się nie da, żeby uczniowie zdążyli przeczytać: ta treść potrzebuje co najmniej ${codeNumber(floor)} s. Możesz skrócić tekst albo sam zmienić czas w kodzie.`;
    duration = shorter;
  } else if (/(dluz|wolniej|za szybk)/.test(r)) {
    duration = Math.min(30, Math.round(duration * 1.3 * 2) / 2);
    tweak += " Wydłużam scenę.";
  }
  const unknownFacts =
    spec.kind === "os-czasu"
      ? " Udawane AI nie zna prawdziwych dat: wpisz je w kodzie sceny (linie „- data | wydarzenie”)."
      : spec.kind === "wykres" && kind !== "math"
        ? " Udawane AI nie wie, jaką funkcję tu pokazać: wpisz własny wzór w linii „funkcja:”."
        : "";
  return {
    code: printScene({ ...spec, duration } as SceneSpec),
    rationale:
      `Przykładowa scena (udawane AI). Rodzaj „${SCENE_KINDS[spec.kind].label}”, bo ${WHY[spec.kind]}. ` +
      `Scena ${input.index + 1} z ${input.storyboard.length}, ${profileNote(input.profile)}.` +
      unknownFacts +
      (reason ? ` Uwzględniam Twoją uwagę: „${reason}”.${tweak}` : ""),
  };
}

/**
 * Niedbała wersja gotowej sceny: tylko do sprawdzania pętli poprawek bez prawdziwego modelu
 * (przełącznik np.debug.aiSloppy, zob. errors.ts). Psuje scenę tak, jak myli się model:
 * - wykres: pierwszy punkt zjeżdża z krzywej (błąd treści, łapie go strażnik prawdy),
 * - inne sceny: czas 1 s (błąd formy, łapie go parser).
 */
export function spoilScene(draft: SceneDraft): SceneDraft {
  const parsed = parseScene(draft.code);
  if (parsed.ok && parsed.scene.kind === "wykres" && parsed.scene.points.length > 0) {
    const s = parsed.scene;
    const [first, ...rest] = s.points;
    // Punkt zostaje w zakresie osi y, żeby parser go przepuścił: ma go złapać dopiero strażnik.
    const shift = s.y ? (s.y[1] - s.y[0]) * 0.15 : 1;
    const y = s.y && first.y + shift > s.y[1] ? first.y - shift : first.y + shift;
    return { ...draft, code: printScene({ ...s, points: [{ ...first, y: Math.round(y * 1000) / 1000 }, ...rest] }) };
  }
  return { ...draft, code: draft.code.replace(/^czas:.*$/m, "czas: 1") };
}

/**
 * Odpowiedź udawanego AI na uwagi automatycznej kontroli: poprawia wskazane miejsca w odesłanej
 * wersji i nie zmienia reszty. Umie trzy rzeczy: usunąć zły czas (aplikacja dobierze go sama),
 * postawić punkty wykresu na krzywej i wydłużyć scenę, gdy tekstu jest za dużo na jej czas.
 * Innych uwag nie umie poprawić i mówi o tym wprost.
 */
export function mockSceneFix(sent: RejectionFeedback<SceneDraft>): SceneDraft {
  const done: string[] = [];
  let code = sent.draft.code;
  let parsed = parseScene(code);
  if (!parsed.ok) {
    const withoutTime = code
      .split("\n")
      .filter((line) => !/^\s*czas\s*:/i.test(line))
      .join("\n");
    const retry = parseScene(withoutTime);
    if (retry.ok) {
      code = withoutTime;
      parsed = retry;
      done.push("usuwam zły czas sceny, więc aplikacja dobiera go do treści");
    }
  }
  if (parsed.ok) {
    let s = parsed.scene;
    if (s.kind === "wykres") {
      const f = parseExpr(s.fn);
      if (f.ok) {
        let moved = 0;
        const points = s.points.map((p) => {
          const y = Math.round(f.fn(p.x) * 1000) / 1000;
          if (!Number.isFinite(y) || Math.abs(y - p.y) < 1e-9) return p;
          moved += 1;
          return { ...p, y };
        });
        if (moved > 0) {
          s = { ...s, points };
          done.push("liczę jeszcze raz współrzędne punktów ze wzoru funkcji");
        }
      }
    }
    const tempo = readingTempo(s);
    if (tempo.tooFast && tempo.minSeconds <= LIMITS.maxDuration) {
      s = { ...s, duration: tempo.minSeconds };
      done.push("wydłużam scenę, żeby uczniowie zdążyli przeczytać");
    }
    code = printScene(s);
  }
  const note = done.length
    ? ` Po uwagach automatycznej kontroli: ${done.join("; ")}.`
    : " Udawane AI nie umie poprawić uwag automatycznej kontroli do tej sceny.";
  return { code, rationale: sent.draft.rationale + note };
}
