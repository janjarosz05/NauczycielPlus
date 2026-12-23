import { describeAutoFix } from "@/lib/ai/autofix";
import type { AutoFixReport } from "@/lib/types";

/**
 * Ślad po pętli poprawek przy propozycji AI: co automatyczna kontrola odesłała do poprawki
 * i którą wersję widać. Pojawia się tylko wtedy, gdy kontrola miała uwagi do pierwszej wersji.
 * Poprawka AI nigdy nie dzieje się po cichu, a decyzja i tak należy do nauczyciela.
 */
export function AutoFixNote({ report, what }: { report: AutoFixReport; what?: string }) {
  if (report.sent.length === 0) return null;
  const text = describeAutoFix(report, what);
  const warn = text.tone === "warn";
  return (
    <div className={`space-y-1 border-l-4 py-0.5 pl-3 text-[0.95rem] ${warn ? "border-warn" : "border-border"}`} data-testid="auto-fix">
      <p className={warn ? "text-warn" : undefined}>
        <strong>{text.lead}</strong> {text.rest}
      </p>
      <details className="text-muted">
        <summary className="cursor-pointer font-semibold">Co kontrola odesłała do AI ({report.sent.length})</summary>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {report.sent.map((message, i) => (
            <li key={i}>{message}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
