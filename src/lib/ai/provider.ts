import type {
  OutlineDraft,
  SceneDraft,
  SlideDraft,
  StoryboardDraft,
  TaskDraft,
  TaskType,
  TeacherProfile,
} from "../types";

/** Informacja zwrotna, którą AI ma uwzględnić przy kolejnej propozycji: od nauczyciela albo od automatycznej kontroli. */
export interface RejectionFeedback<T = TaskDraft> {
  draft: T;
  reason?: string;
  /**
   * true: to nie nauczyciel odrzucił tę wersję, tylko automatyczna kontrola (parser, strażnik prawdy)
   * odesłała ją z listą uwag. AI ma poprawić wskazane miejsca i nie zmieniać reszty (lib/ai/autofix.ts).
   */
  auto?: boolean;
}

export interface ProposeTasksInput {
  topic: string;
  count: number;
  types: TaskType[];
  profile: TeacherProfile;
  /** Odrzucone propozycje z powodami: AI ma się z nich uczyć. */
  rejected?: RejectionFeedback[];
  /** Zadania, które nauczyciel już ma w klasówce: AI nie powinno ich powtarzać. */
  existing?: TaskDraft[];
  /** Tekst lekcji: jedyne źródło faktów dla zadań. */
  material?: string;
  /** Fragmenty tekstu lekcji bez zadań: AI ma ułożyć zadania właśnie z nich. */
  focus?: string[];
}

export interface ProposeOutlineInput {
  topic: string;
  /** Ile slajdów z treścią (bez slajdu tytułowego). */
  count: number;
  profile: TeacherProfile;
  context?: string;
}

export interface ProposeSlideInput {
  topic: string;
  /** Punkt konspektu zatwierdzony przez nauczyciela. */
  item: OutlineDraft;
  /** Cały zatwierdzony konspekt, żeby slajdy się nie powtarzały. */
  outline: OutlineDraft[];
  index: number;
  profile: TeacherProfile;
  context?: string;
  rejected?: RejectionFeedback<SlideDraft>[];
}

export interface ProposeStoryboardInput {
  topic: string;
  /** Ile scen (razem z planszą tytułową). */
  count: number;
  profile: TeacherProfile;
  context?: string;
}

export interface ProposeSceneInput {
  topic: string;
  /** Scena ze scenariusza zatwierdzonego przez nauczyciela (rodzaj, tytuł, cel). */
  item: StoryboardDraft;
  /** Cały zatwierdzony scenariusz, żeby sceny się nie powtarzały. */
  storyboard: StoryboardDraft[];
  index: number;
  profile: TeacherProfile;
  context?: string;
  /** Odrzucone wersje tej sceny z powodami. */
  rejected?: RejectionFeedback<SceneDraft>[];
}

/**
 * Kontrakt "pracownika". Dostawca AI może tylko PROPONOWAĆ.
 * Nie ma tu żadnej metody, która cokolwiek zatwierdza albo zapisuje:
 * to robi wyłącznie interfejs, po decyzji nauczyciela.
 *
 * Dziś implementuje go MockProvider, w kroku 4 dojdzie prawdziwy model.
 */
export interface AIProvider {
  readonly name: string;
  /** "mock": treści z szablonów (tryb próbny), "real": prawdziwy model. Pokazuje to pasek nad każdą stroną. */
  readonly mode: "mock" | "real";
  proposeTasks(input: ProposeTasksInput): Promise<TaskDraft[]>;
  proposeOutline(input: ProposeOutlineInput): Promise<OutlineDraft[]>;
  proposeSlide(input: ProposeSlideInput): Promise<SlideDraft>;
  /** Scenariusz filmiku: jakie sceny, w jakiej kolejności i po co. */
  proposeStoryboard(input: ProposeStoryboardInput): Promise<StoryboardDraft[]>;
  /** Kod jednej sceny w języku scen (lib/animation/code.ts). Aplikacja sprawdza go przed pokazaniem. */
  proposeScene(input: ProposeSceneInput): Promise<SceneDraft>;
}
