// Wspólne typy aplikacji. Wszystko, co proponuje AI, jest "propozycją",
// o której losie decyduje nauczyciel.

import type { SceneKind } from "./animation/scene";
import type { GradeStep } from "./exams/grades";
import type { SheetStyleId } from "./export/sheetStyle";
import type { OwnTheme } from "./themes";

export type TaskType =
  | "zamkniete"
  | "otwarte"
  | "prawda-falsz"
  | "uzupelnianie"
  | "obliczeniowe";

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  zamkniete: "Zamknięte (ABCD)",
  otwarte: "Otwarte",
  "prawda-falsz": "Prawda / fałsz",
  uzupelnianie: "Uzupełnianie luk",
  obliczeniowe: "Obliczeniowe",
};

export type Style = "zwiezly" | "przystepny" | "akademicki";

export const STYLE_LABELS: Record<Style, string> = {
  zwiezly: "Zwięzły",
  przystepny: "Przystępny, z przykładami",
  akademicki: "Akademicki, precyzyjny",
};

/** Ustawienia, które nauczyciel konfiguruje sam pod siebie. */
export interface TeacherProfile {
  name: string;
  subject: string;
  level: string;
  style: Style;
  taskTypes: TaskType[];
  /** Dowolne wskazówki dla AI, np. "unikaj pytań podchwytliwych". */
  notes: string;
  /** Skala ocen: progi procentowe do klucza odpowiedzi (lib/exams/grades.ts). */
  gradeScale: GradeStep[];
  /** Domyślny motyw prezentacji i filmików: gotowy (lib/themes.ts) albo własny z listy niżej. */
  theme: string;
  /** Motywy ułożone przez nauczyciela. */
  ownThemes: OwnTheme[];
  /** Domyślny styl wydruku klasówek (lib/export/sheetStyle.ts). */
  sheetStyle: SheetStyleId;
}

/** Jedno zadanie na klasówkę, tak jak je proponuje AI. */
export interface TaskDraft {
  type: TaskType;
  content: string;
  options?: string[];
  answer: string;
  points: number;
  /** Uzasadnienie AI: dlaczego takie zadanie. Pomaga nauczycielowi ocenić propozycję. */
  rationale: string;
  /**
   * Dosłowny cytat z tekstu lekcji, na którym AI oparło zadanie (tylko w klasówce z tekstem lekcji).
   * Logika sprawdza, czy ten cytat naprawdę jest w tekście (lib/exams/material.ts).
   */
  source?: string;
  /** Szablon z trybu próbnego (udawane AI), nie propozycja prawdziwego AI. Karta mówi to wprost. */
  sample?: true;
}

/** Decyzja nauczyciela. AI nigdy jej nie ustawia. */
export type Decision = "pending" | "accepted" | "edited" | "rejected";

/** Kto jest autorem: AI (propozycja) czy nauczyciel (własne zadanie). */
export type Source = "ai" | "teacher";

export interface Proposal<T> {
  id: string;
  /** Wersja aktualna (po ewentualnej edycji nauczyciela). */
  draft: T;
  /** Wersja oryginalna od AI, żeby było widać, co zmienił człowiek. */
  original: T;
  decision: Decision;
  rejectionReason?: string;
  /** Brak pola oznacza propozycję AI (zgodność z krokiem 1). */
  source?: Source;
}

/**
 * Wersja zadania dla grupy B. Robi ją logika (lib/exams/variant.ts), nie AI:
 * - "numbers": inne liczby w rachunku albo równaniu i klucz policzony z nowej treści,
 * - "options": te same odpowiedzi zadania zamkniętego w innej kolejności,
 * - "same": to samo zadanie co w grupie A, bo logika nie umie go zmienić z pewnym kluczem,
 * - "own": wersja wpisana przez nauczyciela.
 */
export interface TaskVariant {
  draft: TaskDraft;
  how: "numbers" | "options" | "same" | "own";
  /** Jedno zdanie dla nauczyciela: co logika zrobiła albo dlaczego nic nie zmieniła. */
  note: string;
  /** Zadanie grupy A, z którego powstała ta wersja. Gdy A się zmieni, wersję logiki liczymy od nowa. */
  basedOn: TaskDraft;
  /** Które to losowanie liczb (0 to pierwsze). */
  roll: number;
}

/** Zadanie w klasówce: propozycja z decyzją nauczyciela i, gdy klasówka ma dwie grupy, wersja dla grupy B. */
export interface ExamItem extends Proposal<TaskDraft> {
  variantB?: TaskVariant;
}

/** Klasówka (sprawdzian) zapisana w przeglądarce nauczyciela. */
export interface Exam {
  id: string;
  title: string;
  subject: string;
  level: string;
  /** Temat, o który nauczyciel prosi AI. */
  topic: string;
  /**
   * Tekst lekcji wklejony przez nauczyciela (fragment podręcznika, notatki, źródło).
   * Gdy jest, AI układa zadania tylko z niego, a logika sprawdza je na jego tle.
   */
  material?: string;
  /** Polecenie dla uczniów, drukowane pod tytułem. */
  instructions: string;
  durationMin: number | null;
  createdAt: number;
  updatedAt: number;
  /**
   * Wszystkie zadania: propozycje AI (każda z decyzją nauczyciela) i zadania nauczyciela.
   * Kolejność w tablicy to kolejność w arkuszu.
   */
  items: ExamItem[];
  /** true: klasówka ma grupy A i B. Zadania w klasówce mają wtedy wersję B (ExamItem.variantB). */
  groupB?: boolean;
  /** false: klucz odpowiedzi bez skali ocen. Brak pola znaczy: ze skalą. */
  gradesInKey?: boolean;
  /** Styl wydruku wybrany dla tej klasówki. Brak pola: domyślny z profilu. */
  sheetStyle?: SheetStyleId;
}

/** Punkt konspektu w wersji od AI: przyszły slajd. */
export interface OutlineDraft {
  title: string;
  /** Co uczniowie mają wynieść z tego slajdu. */
  goal: string;
}

/** Punkt konspektu w prezentacji. Nauczyciel układa konspekt, zanim AI napisze slajdy. */
export interface OutlineItem extends OutlineDraft {
  id: string;
  source: Source;
  /** Tytuł zaproponowany przez AI, żeby było widać, co zmienił nauczyciel. */
  aiTitle?: string;
}

/**
 * Układ slajdu: jak pokazać treść. „punkty” to zwykła lista.
 * Znaczenie linii treści w każdym układzie opisuje lib/presentations/layouts.ts.
 */
export type SlideLayout = "punkty" | "os-czasu" | "schemat" | "porownanie" | "cytat" | "pytanie";

/** Kolory do wyboru przy tekście: role motywu, a nie dowolne barwy, więc po zmianie motywu tekst dalej jest czytelny. */
export type PartColor = "ink" | "accent" | "muted";

/** Wygląd jednego elementu slajdu zmieniony przez nauczyciela. Brak pola: tak, jak wyszło z układu. */
export interface PartLook {
  /** Wielkość liter względem tej, którą wyliczył układ (1 to bez zmian). */
  scale?: number;
  bold?: boolean;
  italic?: boolean;
  color?: PartColor;
  /** Zakreślacz: tło pod tekstem w jasnym kolorze motywu. */
  mark?: boolean;
  align?: "left" | "center";
}

/**
 * Element dołożony przez nauczyciela na slajd: tekst, ramka z tekstem albo strzałka. Stoi tam, gdzie go położył.
 * Miejsce i rozmiar są w calach, jak w PowerPoincie (slajd 13,333 × 7,5).
 */
export type SlideExtra =
  /** Wysokość tekstu wynika z treści, więc jej nie zapisujemy. */
  | { id: string; kind: "tekst"; x: number; y: number; w: number; text: string }
  | { id: string; kind: "ramka"; x: number; y: number; w: number; h: number; text: string; fill?: "soft" | "solid" | "none" }
  | { id: string; kind: "strzalka"; x1: number; y1: number; x2: number; y2: number };

/** Treść jednego slajdu zaproponowana przez AI. */
export interface SlideDraft {
  title: string;
  /** Linie treści. Bez układu (albo w układzie „punkty”) to po prostu punkty listy. */
  bullets: string[];
  /** Brak pola znaczy: punkty (także w prezentacjach zapisanych, zanim powstały układy). */
  layout?: SlideLayout;
  /** Wygląd zmieniony przy pojedynczych elementach, np. „event:1:label”. Nazwy elementów: lib/presentations/parts.ts. */
  looks?: Record<string, PartLook>;
  /** Elementy dołożone przez nauczyciela. AI ich nie proponuje. */
  extras?: SlideExtra[];
  /** Notatki dla nauczyciela: nie są widoczne na slajdzie. */
  notes: string;
  /** Uzasadnienie AI: dlaczego taka treść. */
  rationale: string;
}

/** Propozycja slajdu przypisana do punktu konspektu. */
export interface SlideProposal extends Proposal<SlideDraft> {
  outlineId: string;
}

/** Prezentacja zapisana w przeglądarce nauczyciela. */
export interface Presentation {
  id: string;
  title: string;
  subject: string;
  level: string;
  topic: string;
  /** Dodatkowy kontekst dla AI, np. "lekcja powtórzeniowa przed sprawdzianem". */
  context: string;
  /** Etap pracy: najpierw konspekt, a po jego zatwierdzeniu slajdy. */
  stage: "outline" | "slides";
  outline: OutlineItem[];
  /** Wszystkie propozycje slajdów, także odrzucone (historia decyzji). */
  slides: SlideProposal[];
  /** Motyw wybrany dla tej prezentacji. Brak pola: domyślny z profilu. */
  theme?: string;
  createdAt: number;
  updatedAt: number;
}

/** Scena w scenariuszu filmiku, tak jak ją proponuje AI: co ma pokazać i po co. */
export interface StoryboardDraft {
  kind: SceneKind;
  title: string;
  /** Co uczeń ma zrozumieć po tej scenie. */
  goal: string;
}

/** Punkt scenariusza filmiku. Nauczyciel układa scenariusz, zanim AI napisze kod scen. */
export interface StoryboardItem extends StoryboardDraft {
  id: string;
  source: Source;
  /** Tytuł i rodzaj od AI, żeby było widać, co zmienił nauczyciel. */
  aiTitle?: string;
  aiKind?: SceneKind;
}

/** Scena zaproponowana przez AI: kod w języku scen (zob. lib/animation/code.ts) i uzasadnienie. */
export interface SceneDraft {
  code: string;
  rationale: string;
}

/**
 * Raport pętli poprawek (lib/ai/autofix.ts): co automatyczna kontrola odesłała AI do poprawki
 * i którą wersję widzi nauczyciel. Zapisany przy propozycji, żeby poprawka nigdy nie była po cichu.
 */
export interface AutoFixReport {
  /** Ile poprawek AI zrobiło po uwagach kontroli. */
  rounds: number;
  /** Uwagi do pierwszej wersji, które kontrola odesłała do AI. Puste, gdy pierwsza wersja przeszła. */
  sent: string[];
  /** Którą wersję widzi nauczyciel: poprawioną czy pierwszą (gdy poprawka wyszła gorzej albo się nie udała). */
  shown: "fixed" | "first";
  /** Ile uwag kontrola miała do wersji, którą widzi nauczyciel, w chwili gdy AI ją oddało. */
  remaining: number;
  /** Komunikat błędu, gdy AI nie odpowiedziało na prośbę o poprawkę. */
  fixError?: string;
}

/** Propozycja sceny przypisana do punktu scenariusza. */
export interface SceneProposal extends Proposal<SceneDraft> {
  itemId: string;
  /** Punkt scenariusza taki, jaki był, gdy AI pisało tę scenę. Brak pola: stare dane, bez sprawdzenia. */
  forItem?: StoryboardDraft;
  /** Jest tylko wtedy, gdy kontrola miała uwagi do pierwszej wersji od AI. */
  autoFix?: AutoFixReport;
  /** Numer slajdu, z którego aplikacja złożyła tę scenę (bez AI). Brak pola: scenę napisało AI. */
  fromSlide?: number;
}

/** Filmik animowany kodem, zapisany w przeglądarce nauczyciela. */
export interface Video {
  id: string;
  title: string;
  subject: string;
  level: string;
  topic: string;
  context: string;
  /** Etap pracy: najpierw scenariusz, a po jego zatwierdzeniu sceny. */
  stage: "storyboard" | "scenes";
  storyboard: StoryboardItem[];
  /** Wszystkie propozycje scen, także odrzucone (historia decyzji). */
  scenes: SceneProposal[];
  /** Motyw wybrany dla tego filmiku. Brak pola: domyślny z profilu. */
  theme?: string;
  /** Styl filmiku: ruch, tło i przejścia (lib/animation/styles.ts). Brak pola: spokojny. */
  style?: string;
  /** Prezentacja, z której powstał filmik. Brak pola: filmik zaczęty od scenariusza. */
  fromPresentation?: { id: string; title: string };
  createdAt: number;
  updatedAt: number;
}
