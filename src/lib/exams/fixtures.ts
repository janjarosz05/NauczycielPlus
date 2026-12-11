// Dane przykładowe do testów jednostkowych.
import type { Exam, TaskDraft } from "../types";
import { newOwnTask, newProposal } from "./ops";

export const draft = (content: string, extra: Partial<TaskDraft> = {}): TaskDraft => ({
  type: "otwarte",
  content,
  answer: `odpowiedź: ${content}`,
  points: 2,
  rationale: "",
  ...extra,
});

/** Klasówka z czterema propozycjami AI (wszystkie czekają) i jednym zadaniem nauczyciela. */
export function sampleExam(): Exam {
  return {
    id: "e1",
    title: "Fotosynteza — sprawdzian",
    subject: "biologia",
    level: "7 klasa",
    topic: "fotosynteza",
    instructions: "Czytaj uważnie polecenia.",
    durationMin: 45,
    createdAt: 1,
    updatedAt: 1,
    items: [
      newProposal("a", draft("Zadanie A")),
      newProposal("b", draft("Zadanie B")),
      newProposal("c", draft("Zadanie C")),
      newProposal("d", draft("Zadanie D")),
      newOwnTask(
        "own",
        draft("Które organelle prowadzą fotosyntezę?", {
          type: "zamkniete",
          options: ["Mitochondria", "Chloroplasty", "Rybosomy", " "],
          answer: "B",
          points: 1,
        }),
      ),
    ],
  };
}
