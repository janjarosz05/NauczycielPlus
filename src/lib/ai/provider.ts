import type { TaskDraft, TaskType, TeacherProfile } from "../types";

/** Informacja zwrotna od nauczyciela, którą AI ma uwzględnić przy kolejnej propozycji. */
export interface RejectionFeedback {
  draft: TaskDraft;
  reason?: string;
}

export interface ProposeTasksInput {
  topic: string;
  count: number;
  types: TaskType[];
  profile: TeacherProfile;
  rejected?: RejectionFeedback[];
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
  proposeTasks(input: ProposeTasksInput): Promise<TaskDraft[]>;
}
