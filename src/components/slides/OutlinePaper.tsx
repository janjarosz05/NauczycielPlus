"use client";

import { useEffect, useRef } from "react";
import { newId } from "@/lib/collection";
import * as ops from "@/lib/presentations/ops";
import type { Presentation } from "@/lib/types";
import { coverText } from "./deck";
import { OutlineEditor } from "./OutlineEditor";
import { OutlineReading } from "./OutlineReading";
import type { Up } from "./useSlideRequests";

/** Konspekt jako biała kartka na blacie: przed zatwierdzeniem z polami, po zatwierdzeniu do czytania. */
export function OutlinePaper({ p, up, busy, onApprove }: { p: Presentation; up: Up; busy: boolean; onApprove: () => void }) {
  const approved = p.stage === "slides";
  const hasOutline = p.outline.length > 0;
  const ready = ops.canApprove(p);
  const kept = ops.deck(p).map(({ item }) => item.id);

  const root = useRef<HTMLElement>(null);
  /** „Zmień konspekt” znika po kliknięciu, więc fokus dostaje pierwsze pole, a na telefonie nagłówek (bez klawiatury). */
  const reopened = useRef(false);
  useEffect(() => {
    if (!reopened.current || approved) return;
    reopened.current = false;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const target = root.current?.querySelector<HTMLElement>(touch ? "h2" : ".outline-input");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  });

  return (
    <section
      ref={root}
      className="paper bg-card"
      aria-labelledby="outline-heading"
      // Przeglądarka nie przewija do pola, które „widać”, choć leży pod przyklejonym paskiem. scrollIntoView liczy ten margines.
      onFocus={(e) => e.target.matches(":focus-visible") && e.target.scrollIntoView({ block: "nearest" })}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id="outline-heading" className="text-2xl" tabIndex={-1}>
          Konspekt
        </h2>
        {approved && (
          <>
            <p className="badge-kept">zatwierdzony</p>
            <button
              type="button"
              className="btn sm:ml-auto"
              disabled={busy}
              onClick={() => {
                reopened.current = true;
                up(ops.reopenOutline);
              }}
            >
              ✎ Zmień konspekt
            </button>
          </>
        )}
      </div>
      {!approved && (
        <p className="text-muted">
          {hasOutline ? "Popraw tytuły i kolejność. Slajdy powstaną po zatwierdzeniu." : "Tu pojawią się punkty lekcji. Możesz też wpisać je samodzielnie."}
        </p>
      )}

      <div className="mt-4 outline-row">
        <span className="outline-no" aria-hidden>
          1.
        </span>
        <p className="col-span-2 min-w-0 px-1.5">
          <strong>{coverText(p).title}</strong> <span className="text-muted">· slajd tytułowy, robi się sam</span>
        </p>
      </div>

      {busy && (
        <div className="space-y-3 py-4" role="status">
          <p className="font-semibold">AI przygotowuje konspekt…</p>
          {[80, 55, 70].map((w) => (
            <span key={w} className="skeleton-line" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}

      {approved ? (
        <OutlineReading outline={p.outline} />
      ) : (
        <>
          <OutlineEditor
            outline={p.outline}
            kept={kept}
            onUpdate={(id, patch) => up((x) => ops.updateOutlineItem(x, id, patch))}
            onMove={(id, dir) => up((x) => ops.moveOutlineItem(x, id, dir))}
            onRemove={(id) => up((x) => ops.removeOutlineItem(x, id))}
            onAdd={() => up((x) => ops.addOutlineItem(x, newId()))}
          />
          {hasOutline && (
            <div className="outline-approve">
              <button type="button" className="btn-go" disabled={!ready || busy} onClick={onApprove}>
                Zatwierdzam konspekt
              </button>
              <p className="min-w-48 flex-1 text-muted">
                {ready ? "AI zaproponuje każdy slajd, a Ty o każdym zdecydujesz." : "Każdy punkt musi mieć tytuł."}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
