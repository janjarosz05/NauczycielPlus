"use client";

import { useEffect, useRef, useState } from "react";
import { Workbench } from "@/components/bench/Workbench";
import { useAutoAsk } from "@/components/bench/useAutoAsk";
import { plural } from "@/lib/pl";
import type { FilmStyle } from "@/lib/animation/styles";
import type { Theme } from "@/lib/themes";
import type { TeacherProfile, Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import { updateVideo } from "@/lib/videos/store";
import { focusOn } from "@/components/bench/focus";
import { SavePanel } from "./SavePanel";
import { ScenePlayer } from "./ScenePlayer";
import { ScenesPanel } from "./ScenesPanel";
import { CurrentScene, SceneStrip } from "./SceneStage";
import { StoryboardPaper } from "./StoryboardPaper";
import { StoryboardRead } from "./StoryboardRead";
import { TopicPanel } from "./TopicPanel";
import { useFilmExport } from "./useFilmExport";
import { useSceneDesk } from "./useSceneDesk";
import { useSceneRequests, type Up } from "./useSceneRequests";
import { useStoryboardRequest } from "./useStoryboardRequest";
import { useWide } from "./useWide";

type StepId = "topic" | "scenes" | "save";

/** Warsztat filmiku: temat i scenariusz, potem decyzje o scenach, na końcu plik. */
export function VideoWorkbench({
  v,
  profile,
  theme,
  style,
  own,
}: {
  v: Video;
  profile: TeacherProfile;
  theme: Theme;
  style: FilmStyle;
  own: readonly Theme[];
}) {
  const up: Up = (fn) => updateVideo(v.id, fn);
  const wide = useWide();
  const requests = useSceneRequests(up, profile);
  const storyboard = useStoryboardRequest(v, up, profile);
  const headRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const desk = useSceneDesk(v, up, requests, headRef, topRef);
  const film = useFilmExport(v, theme, style);
  // Filmik z prezentacji jest od razu gotowy, więc otwiera się na zapisie.
  const [step, setStep] = useState<StepId>(() => (v.stage === "storyboard" ? "topic" : v.fromPresentation ? "save" : "scenes"));
  /** Kliknięcie sceny na taśmie i zatwierdzenie wracają na telefonie z blatu do panelu. */
  const [picks, setPicks] = useState(0);
  /** Co nauczyciel właśnie zrobił na kartce: od tego zależy, gdzie ma stanąć fokus. */
  const [moved, setMoved] = useState<"reopen" | "approve" | null>(null);

  useEffect(() => {
    if (moved === "approve") focusOn(headRef.current);
  }, [moved]);

  useAutoAsk(() => {
    if (v.stage === "storyboard" && !v.storyboard.length && v.topic.trim()) storyboard.propose();
  });

  // Zmiana kroku to samo zaglądanie: niczego w filmiku nie zmienia.
  function goStep(id: StepId) {
    setMoved(null);
    setStep(id);
  }

  function reopen() {
    up(ops.reopenStoryboard);
    setMoved("reopen");
  }

  function approve() {
    const next = ops.approveStoryboard(v);
    up(ops.approveStoryboard);
    requests.request(ops.missingScenes(next), next);
    setStep("scenes");
    setPicks((n) => n + 1);
    setMoved("approve");
  }

  const s = ops.summary(v);
  const approved = v.stage === "scenes";
  const ready = s.pending === 0 && s.missing === 0 && s.kept > 0 && requests.generating.length === 0;
  const count = `${v.storyboard.length} ${plural(v.storyboard.length, "scena", "sceny", "scen")}`;
  const paper = approved ? (
    <StoryboardRead v={v} focus={moved === "approve" && step === "topic"} onEdit={reopen} />
  ) : (
    <StoryboardPaper v={v} up={up} busy={storyboard.busy} focus={moved === "reopen"} onApprove={approve} />
  );
  /** Kartka leży na blacie przy temacie i zawsze, dopóki scenariusz czeka na zatwierdzenie. */
  const script = !approved || step === "topic";

  const panel =
    step === "save" ? (
      <SavePanel
        v={v}
        up={up}
        film={film}
        theme={theme}
        style={style}
        own={own}
        onScenes={() => goStep("scenes")}
        onTopic={() => goStep("topic")}
      />
    ) : step === "topic" ? (
      <TopicPanel v={v} up={up} ai={storyboard} />
    ) : approved ? (
      <ScenesPanel
        v={v}
        desk={desk}
        requests={requests}
        wide={wide}
        ready={ready}
        headRef={headRef}
        topRef={topRef}
        onSaveStep={() => goStep("save")}
      />
    ) : (
      <div className="space-y-3">
        <p>
          {v.scenes.length
            ? "Sceny i Twoje decyzje czekają. Zatwierdź scenariusz, żeby do nich wrócić."
            : v.storyboard.length
              ? "Najpierw zatwierdź scenariusz."
            : "Najpierw wpisz temat i poproś AI o scenariusz."}
        </p>
        <button type="button" className="btn" onClick={() => goStep("topic")}>
          Przejdź do scenariusza
        </button>
      </div>
    );

  const stage = script ? (
    paper
  ) : step === "save" ? (
    <div className="stage-wide">
      <div className="stage-big" data-player data-testid="film-player">
        {film.specs.length ? (
          <ScenePlayer scenes={film.specs} fades poster="first" label={`Cały filmik: ${v.title}`} />
        ) : (
          <div className="empty film-blank">Filmik pojawi się tu, gdy zaakceptujesz pierwszą scenę.</div>
        )}
      </div>
    </div>
  ) : (
    desk.item && (
      <div className="stage-wide film-stage">
        {wide && (
          <div className="stage-big">
            <CurrentScene desk={desk} requests={requests} />
          </div>
        )}
        <SceneStrip
          v={v}
          desk={desk}
          requests={requests}
          onPick={(id) => {
            desk.select(id);
            setPicks((n) => n + 1);
          }}
        />
      </div>
    )
  );

  return (
    <Workbench<StepId>
      area="video"
      back={{ href: "/filmiki", label: "Wszystkie filmiki" }}
      title={{ value: v.title, label: "Tytuł filmiku", onChange: (title) => up((x) => ({ ...x, title })) }}
      meta={["Filmik", v.subject, v.level].filter(Boolean).join(" · ")}
      action={
        approved && step !== "save" && s.kept > 0 ? (
          <button type="button" className="btn-desk" onClick={() => goStep("save")}>
            ↓ Pobierz
          </button>
        ) : undefined
      }
      steps={[
        { id: "topic", label: "Temat", done: approved },
        { id: "scenes", label: "Sceny", done: approved && ready, waiting: approved ? s.pending : 0 },
        { id: "save", label: "Pobranie", done: film.state.status === "done" },
      ]}
      step={step}
      onStep={goStep}
      stage={stage}
      stageName={script ? "scenariusz" : step === "save" ? "filmik" : "wszystkie sceny"}
      stageNote={v.storyboard.length && (script || step === "save") ? count : undefined}
      stageKey={storyboard.made ? `${storyboard.made}` : null}
      panelKey={picks ? `${picks}` : null}
    >
      {panel}
    </Workbench>
  );
}
