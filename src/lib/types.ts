// Wspólne typy aplikacji. Wszystko, co proponuje AI, jest "propozycją",
// o której losie decyduje nauczyciel.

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

/** Klasówka (sprawdzian) zapisana w przeglądarce nauczyciela. */
export interface Exam {
  id: string;
  title: string;
  subject: string;
  level: string;
  /** Temat, o który nauczyciel prosi AI. */
  topic: string;
  /** Polecenie dla uczniów, drukowane pod tytułem. */
  instructions: string;
  durationMin: number | null;
  createdAt: number;
  updatedAt: number;
  /**
   * Wszystkie zadania: propozycje AI (każda z decyzją nauczyciela) i zadania nauczyciela.
   * Kolejność w tablicy to kolejność w arkuszu.
   */
  items: Proposal<TaskDraft>[];
}
