"use client";

import { useEffect, useRef } from "react";
import { newId } from "@/lib/collection";
import { plural } from "@/lib/pl";
import type { Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import { focusOn } from "@/components/bench/focus";
import { StoryboardEditor } from "./StoryboardEditor";
import type { Up } from "./useSceneRequests";

/** Scenariusz jako kartka na blacie: tu się go układa i zatwierdza. */
export function StoryboardPaper({
  v,
  up,
  busy,
  focus,
  onApprove,
}: {
  v: Video;
  up: Up;
  busy: boolean;
  /** Nauczyciel właśnie kliknął „Zmień scenariusz”: fokus idzie na pierwsze pole. */
  focus: boolean;
  onApprove: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  // Na ekranie dotykowym zamiast pola bierze go nagłówek, żeby klawiatura nie wyskakiwała sama.
  useEffect(() => {
    if (!focus) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    focusOn(root.current?.querySelector<HTMLElement>(touch ? "h2" : "ol textarea"));
  }, [focus]);
  const n = v.storyboard.length;
  const ready = ops.canApprove(v);
  return (
    <article ref={root} className="paper bg-card film-script" aria-labelledby="storyboard-heading">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 tabIndex={-1} id="storyboard-heading" className="text-2xl">
          Scenariusz
        </h2>
        {n > 0 && (
          <span className="text-muted">
            {n} {plural(n, "scena", "sceny", "scen")}
          </span>
        )}
      </header>
      {busy && (
        <div className="space-y-3 py-6" role="status">
          <p>AI przygotowuje scenariusz…</p>
          {[80, 100, 65, 90].map((w) => (
            <span key={w} className="skeleton-line" style={{ width: `${w}%` }} />
          ))}
        </div>
      )}
      {!busy && n === 0 && (
        <p className="empty my-4">Tu pojawi się plan filmiku, scena po scenie. Poproś AI albo dopisz scenę samodzielnie.</p>
      )}
      <StoryboardEditor
        storyboard={v.storyboard}
        onUpdate={(id, patch) => up((x) => ops.updateStoryboardItem(x, id, patch))}
        onMove={(id, dir) => up((x) => ops.moveStoryboardItem(x, id, dir))}
        onRemove={(id) => up((x) => ops.removeStoryboardItem(x, id))}
        onAdd={() => up((x) => ops.addStoryboardItem(x, newId()))}
      />
      {n > 0 && (
        <footer className="film-approve">
          <p className={`min-w-48 flex-1 text-muted ${ready ? "max-sm:hidden" : ""}`}>
            {ready ? "Potem AI napisze sceny. O każdej zdecydujesz osobno." : "Każda scena musi mieć tytuł."}
          </p>
          <button type="button" className="btn-go" disabled={!ready} onClick={onApprove}>
            Zatwierdzam scenariusz
          </button>
        </footer>
      )}
    </article>
  );
}
