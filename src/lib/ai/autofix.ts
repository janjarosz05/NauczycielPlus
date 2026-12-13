/**
 * Pętla poprawek: AI pisze, logika sprawdza, a gdy coś się nie zgadza, AI dostaje listę uwag
 * i poprawia propozycję. Najwyżej raz (`maxRounds`), żeby czas i koszt były przewidywalne.
 *
 * Pętla niczego nie zatwierdza i niczego nie ukrywa. Wynik zawsze trafia do nauczyciela
 * jako propozycja, razem z raportem: co kontrola odesłała do poprawki i którą wersję widać.
 * Ten plik nie wie, czym jest propozycja (scena, zadanie): dostaje funkcję, która prosi AI,
 * i funkcję, która sprawdza wynik.
 */
import { plural } from "../pl";
import type { AutoFixReport } from "../types";
import { aiErrorMessage } from "./errors";
import type { RejectionFeedback } from "./provider";

/** Uwaga automatycznej kontroli. „form”: propozycji nie da się pokazać. „content”: da się, ale coś się nie zgadza. */
export interface Issue {
  severity: "form" | "content";
  message: string;
}

/** Tekst, który AI dostaje razem z odesłaną wersją. */
export function feedbackText(issues: Issue[]): string {
  return [
    "Automatyczna kontrola ma uwagi do tej wersji. Popraw wskazane miejsca i nie zmieniaj reszty:",
    ...issues.map((i) => `- ${i.message}`),
  ].join("\n");
}

/** Mniej znaczy lepiej: najpierw błędy formy (bez nich propozycję w ogóle widać), potem wszystkie uwagi. */
function worse(a: Issue[], b: Issue[]): boolean {
  const form = (x: Issue[]) => x.filter((i) => i.severity === "form").length;
  return form(a) !== form(b) ? form(a) > form(b) : a.length > b.length;
}

export interface AutoFixResult<T> {
  /** Wersja dla nauczyciela: najlepsza z tych, które AI napisało. */
  draft: T;
  /** Uwagi kontroli do tej wersji. Puste, gdy wszystko się zgadza. */
  issues: Issue[];
  report: AutoFixReport;
}

export async function withAutoFix<T>(opts: {
  /** Prosi AI o propozycję. Przy poprawce dostaje odesłane wersje z uwagami kontroli. */
  propose: (feedback: RejectionFeedback<T>[]) => Promise<T>;
  /** Sprawdza propozycję. Pusta lista: nic do poprawienia. */
  inspect: (draft: T) => Issue[];
  /** Ile razy najwyżej AI poprawia po uwagach kontroli. */
  maxRounds?: number;
  /** Wywoływane tuż przed prośbą o poprawkę, żeby interfejs mógł o niej powiedzieć. */
  onFixing?: (issues: Issue[]) => void;
}): Promise<AutoFixResult<T>> {
  const maxRounds = opts.maxRounds ?? 1;
  const first: T = await opts.propose([]);
  let current: Omit<AutoFixResult<T>, "report"> = { draft: first, issues: opts.inspect(first) };
  let best = current;
  const report: AutoFixReport = {
    rounds: 0,
    sent: current.issues.map((i) => i.message),
    shown: "first",
    remaining: current.issues.length,
  };
  const feedback: RejectionFeedback<T>[] = [];

  while (current.issues.length > 0 && report.rounds < maxRounds) {
    feedback.push({ draft: current.draft, reason: feedbackText(current.issues), auto: true });
    opts.onFixing?.(current.issues);
    let next: T;
    try {
      next = await opts.propose(feedback);
    } catch (err) {
      // Pierwsza wersja już jest, więc jej nie gubimy: nauczyciel zobaczy ją razem z uwagami.
      report.fixError = aiErrorMessage(err);
      break;
    }
    report.rounds += 1;
    current = { draft: next, issues: opts.inspect(next) };
    // Przy remisie wygrywa nowsza wersja: AI przynajmniej odniosło się do uwag.
    if (!worse(current.issues, best.issues)) {
      best = current;
      report.shown = "fixed";
    }
  }
  report.remaining = best.issues.length;
  return { ...best, report };
}

/** Raport pętli słowami dla nauczyciela. „ok”: po poprawce kontrola nie ma uwag. „warn”: uwagi zostały. */
export interface AutoFixSummary {
  tone: "ok" | "warn";
  /** Najważniejsze zdanie (pogrubione). */
  lead: string;
  rest: string;
}

/** Co pętla zrobiła z propozycją, w dwóch zdaniach. Wspólne dla scen, a później dla zadań. */
export function describeAutoFix(report: AutoFixReport, what = "scenę"): AutoFixSummary {
  const n = report.sent.length;
  const sent = `${n} ${plural(n, "uwagę", "uwagi", "uwag")}`;
  if (report.fixError) {
    return {
      tone: "warn",
      lead: "AI nie odpowiedziało na prośbę o poprawkę.",
      rest: `Automatyczna kontrola miała ${sent} do tej wersji i odesłała ją do AI, ale poprawka nie przyszła. Widzisz pierwszą wersję, a uwagi są niżej.`,
    };
  }
  if (report.rounds === 0) {
    return {
      tone: "warn",
      lead: "Automatyczna kontrola ma uwagi do tej wersji.",
      rest: "Nie odesłała jej do AI. Uwagi są niżej.",
    };
  }
  if (report.shown === "first") {
    return {
      tone: "warn",
      lead: "Poprawka AI wyszła gorzej, więc widzisz pierwszą wersję.",
      rest: `Automatyczna kontrola miała do niej ${sent} i odesłała ją do AI, ale poprawiona wersja miała więcej błędów. Uwagi są niżej.`,
    };
  }
  if (report.remaining > 0) {
    return {
      tone: "warn",
      lead: `AI poprawiło ${what} raz, ale nie wszystko.`,
      rest: `Automatyczna kontrola miała ${sent} do pierwszej wersji, a do poprawionej ma jeszcze ${report.remaining}. Są niżej. Drugiej poprawki kontrola sama nie zleca.`,
    };
  }
  return {
    tone: "ok",
    lead: `AI poprawiło ${what} po uwagach automatycznej kontroli.`,
    rest: `Kontrola miała ${sent} do pierwszej wersji, a do poprawionej nie ma żadnej. Widzisz wersję poprawioną. Kontrola sprawdza tylko to, co da się policzyć, więc resztę oceń samodzielnie.`,
  };
}
