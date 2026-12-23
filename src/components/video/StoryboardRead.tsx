"use client";

import { useEffect, useRef } from "react";
import { SCENE_KINDS } from "@/lib/animation/scene";
import { plural } from "@/lib/pl";
import type { Video } from "@/lib/types";
import { focusOn } from "@/components/bench/focus";

/**
 * Zatwierdzony scenariusz do czytania: zajrzenie do niego niczego nie zmienia.
 * Dopiero „Zmień scenariusz” cofa zatwierdzenie i pokazuje pola.
 */
export function StoryboardRead({ v, focus, onEdit }: { v: Video; focus: boolean; onEdit: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) focusOn(heading.current);
  }, [focus]);
  const n = v.storyboard.length;
  return (
    <article className="paper bg-card film-script" aria-labelledby="storyboard-heading" data-testid="storyboard-read">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 ref={heading} tabIndex={-1} id="storyboard-heading" className="text-2xl">
          Scenariusz
        </h2>
        <button type="button" className="btn" onClick={onEdit}>
          ✎ Zmień scenariusz
        </button>
        <p className="w-full">
          <span className="badge-kept">zatwierdzony</span>{" "}
          <span className="text-muted">
            {n} {plural(n, "scena", "sceny", "scen")}
          </span>
        </p>
      </header>
      <ol>
        {v.storyboard.map((o, i) => (
          <li key={o.id} className="film-line pb-3" data-testid="storyboard-scene">
            <span className="film-no" aria-hidden>
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="text-sm text-muted">{SCENE_KINDS[o.kind].label}</p>
              <h3 className="text-lg leading-snug font-bold">{o.title}</h3>
              {o.goal && <p>{o.goal}</p>}
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
