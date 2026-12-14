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

/**
 * Tekst lekcji historii do testów klasówki z tekstu lekcji: tytuł bez kropki i cztery akapity,
 * w nich daty, nazwiska i nazwy w różnych formach.
 */
export const HISTORY_LESSON = `Unia lubelska

W 1569 r. na sejmie w Lublinie Korona Królestwa Polskiego i Wielkie Księstwo Litewskie zawarły unię realną. Powstało jedno państwo, nazywane Rzecząpospolitą Obojga Narodów. Unię podpisał król Zygmunt II August, ostatni władca z dynastii Jagiellonów.

Oba państwa miały odtąd wspólnego monarchę, wspólny sejm walny i wspólną politykę zagraniczną. Króla wybierano razem, a sejmy obradowały w Warszawie. Litwa zachowała jednak własny skarb, wojsko, urzędy i prawo.

Przed zawarciem unii król przyłączył do Korony Podlasie, Wołyń i Kijowszczyznę. Dzięki temu szlachta polska zyskała nowe ziemie na wschodzie. Część możnowładców litewskich sprzeciwiała się unii, bo obawiała się utraty wpływów.

Po śmierci Zygmunta Augusta w 1572 r. wygasła dynastia Jagiellonów. Szlachta po raz pierwszy wybrała króla w wolnej elekcji. W 1573 r. królem został Henryk Walezy, który musiał zaprzysiąc artykuły henrykowskie i pacta conventa.`;
