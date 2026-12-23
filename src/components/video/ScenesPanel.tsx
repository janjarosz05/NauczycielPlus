"use client";

import { useEffect, type Ref } from "react";
import { plural } from "@/lib/pl";
import type { Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import { focusOn } from "@/components/bench/focus";
import { FromPresentation } from "./FromPresentation";
import { SceneCard } from "./SceneCard";
import { CurrentScene } from "./SceneStage";
import type { SceneDesk } from "./useSceneDesk";
import type { SceneRequests } from "./useSceneRequests";

/** Strzałki w lewo i w prawo zmieniają scenę, o ile nie służą właśnie do czego innego (pole, odtwarzacz). */
function useArrows(step: (by: -1 | 1) => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, pre, [data-player]")) return;
      e.preventDefault();
      step(e.key === "ArrowLeft" ? -1 : 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

/** Krok 2: tylko bieżąca scena. Na wąskim ekranie jej odtwarzacz stoi tu, nad decyzjami. */
export function ScenesPanel({
  v,
  desk,
  requests,
  wide,
  ready,
  headRef,
  topRef,
  onSaveStep,
}: {
  v: Video;
  desk: SceneDesk;
  requests: SceneRequests;
  wide: boolean;
  /** Każda scena ma decyzję: panel mówi, co dalej. */
  ready: boolean;
  headRef: Ref<HTMLElement>;
  topRef: Ref<HTMLDivElement>;
  onSaveStep: () => void;
}) {
  useArrows(desk.step);
  /** Na pierwszej i ostatniej scenie przycisk się wyłącza, więc fokus przechodzi na sąsiedni. */
  function move(by: -1 | 1, button: HTMLButtonElement) {
    const next = desk.index + by;
    if (next === 0 || next === v.storyboard.length - 1) {
      const other = by > 0 ? button.previousElementSibling : button.nextElementSibling;
      setTimeout(() => focusOn(other as HTMLElement | null));
    }
    desk.step(by);
  }
  const s = ops.summary(v);
  /** Punkty bez sceny, których AI właśnie nie pisze (np. po odświeżeniu strony w trakcie pisania). */
  const missing = ops.missingScenes(v).filter((o) => !requests.generating.includes(o.id));

  return (
    <div ref={topRef} className="space-y-4">
      <p className="text-muted" data-testid="scenes-summary">
        W filmiku: {s.kept} z {s.storyboard} ({ops.formatDuration(s.duration)})
        {s.pending > 0 && ` · czeka na decyzję: ${s.pending}`}
        {s.stale > 0 && ` · do sprawdzenia: ${s.stale}`}
      </p>
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-warn p-3" data-testid="missing-bar">
          <span>
            Brakuje {plural(missing.length, "sceny", "scen", "scen")}: {missing.length}.
          </span>
          <button type="button" className="btn-primary" onClick={() => requests.request(missing, v)}>
            Poproś AI o brakujące sceny
          </button>
        </div>
      )}
      {desk.item ? (
        <>
          {!wide && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button type="button" className="btn" disabled={desk.index === 0} onClick={(e) => move(-1, e.currentTarget)}>
                  ← Poprzednia
                </button>
                <button type="button" className="btn" disabled={desk.index === v.storyboard.length - 1} onClick={(e) => move(1, e.currentTarget)}>
                  Następna →
                </button>
              </div>
              {/* Czekanie i błędy opisuje karta niżej. Przy poprawianiu podgląd zostaje na widoku nad kodem. */}
              {desk.scene && !requests.generating.includes(desk.item.id) && (
                <div className={desk.draft ? "sticky top-0 z-10 bg-card py-2" : undefined}>
                  <CurrentScene desk={desk} requests={requests} />
                </div>
              )}
            </div>
          )}
          <SceneCard key={desk.item.id} v={v} desk={desk} requests={requests} headRef={headRef} />
        </>
      ) : (
        <p className="empty">Scenariusz nie ma scen. Wróć do kroku „Temat”.</p>
      )}
      {ready && !desk.draft && (
        <button type="button" className="btn-go w-full" onClick={onSaveStep}>
          Dalej: pobranie →
        </button>
      )}
      {v.fromPresentation && <FromPresentation from={v.fromPresentation} />}
    </div>
  );
}
