"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { AiError } from "@/components/AiError";
import { NumberField } from "@/components/NumberField";
import { SceneCard } from "@/components/video/SceneCard";
import { ThemeProvider, useTheme } from "@/components/looks/ThemeContext";
import { Fold } from "@/components/Fold";
import { ThemePicker } from "@/components/looks/ThemePicker";
import { FilmStyleProvider, useFilmStyle } from "@/components/video/FilmStyleContext";
import { FilmStylePicker } from "@/components/video/FilmStylePicker";
import { ScenePlayer } from "@/components/video/ScenePlayer";
import { StoryboardEditor } from "@/components/video/StoryboardEditor";
import { getProvider } from "@/lib/ai";
import { proposeCheckedScene } from "@/lib/ai/checked";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { newId } from "@/lib/collection";
import { saveBlob } from "@/lib/export/save";
import { fileBaseName } from "@/lib/export/sheet";
import { plural } from "@/lib/pl";
import { profileOwnThemes, useProfile } from "@/lib/profile";
import { filmStyle } from "@/lib/animation/styles";
import { resolveTheme, themeOf, type Theme } from "@/lib/themes";
import { useHydrated } from "@/lib/store";
import type { StoryboardItem, TeacherProfile, Video } from "@/lib/types";
import * as ops from "@/lib/videos/ops";
import { updateVideo, useVideo } from "@/lib/videos/store";

export function VideoEditor() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const video = useVideo(id);
  const [profile] = useProfile();

  if (!hydrated) return <p className="mx-auto max-w-4xl text-muted">Wczytywanie filmiku…</p>;
  if (!video) {
    return (
      <div className="mx-auto max-w-3xl space-y-2">
        <p>Nie znaleziono tego filmiku. Filmiki są zapisane tylko w przeglądarce, w której je utworzono.</p>
        <Link href="/filmiki" className="text-accent underline">
          Wróć do listy filmików
        </Link>
      </div>
    );
  }
  return <Editor v={video} profile={profile} />;
}

type Up = (fn: (v: Video) => Video) => void;

function Editor({ v, profile }: { v: Video; profile: TeacherProfile }) {
  const up: Up = (fn) => updateVideo(v.id, fn);
  const [generating, setGenerating] = useState<string[]>([]);
  /** Punkty scenariusza, których pierwszą wersję automatyczna kontrola odesłała AI do poprawki. */
  const [fixing, setFixing] = useState<string[]>([]);
  /** Błędy ostatniej próby dla punktu scenariusza (itemId -> komunikat). */
  const [failed, setFailed] = useState<Record<string, string>>({});

  /**
   * Prosi AI o kod scen dla wskazanych punktów scenariusza (każda scena osobno, równolegle).
   * Każdą wersję sprawdza automatyczna kontrola. Przy uwagach AI poprawia raz, a raport z tego
   * zostaje przy propozycji (lib/ai/checked.ts). Decyzję i tak podejmuje nauczyciel.
   */
  async function requestScenes(items: StoryboardItem[], base: Video) {
    const ids = items.map((o) => o.id);
    setGenerating((g) => [...g, ...ids]);
    setFailed((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !ids.includes(k))));
    await Promise.all(
      items.map(async (item) => {
        try {
          const { draft, report } = await proposeCheckedScene(
            getProvider(),
            {
              topic: base.topic,
              item,
              storyboard: base.storyboard,
              index: base.storyboard.findIndex((o) => o.id === item.id),
              profile: profileForMaterial(profile, base),
              context: base.context,
              rejected: ops.rejectedScenes(base, item.id).map((s) => ({ draft: s.draft, reason: s.rejectionReason })),
            },
            { onFixing: () => setFixing((f) => [...f, item.id]) },
          );
          up((x) => ops.addScene(x, ops.newSceneProposal(newId(), item.id, draft, item, report)));
        } catch (err) {
          setFailed((f) => ({ ...f, [item.id]: aiErrorMessage(err) }));
        } finally {
          setGenerating((g) => g.filter((x) => x !== item.id));
          setFixing((f) => f.filter((x) => x !== item.id));
        }
      }),
    );
  }

  function approve() {
    const next = ops.approveStoryboard(v);
    up(ops.approveStoryboard);
    requestScenes(ops.missingScenes(next), next);
  }

  // Motyw wybrany przy tym filmiku, a gdy go nie ma, domyślny z profilu.
  const own = profileOwnThemes(profile);
  const theme = resolveTheme(v.theme, profile.theme, own);

  return (
    <ThemeProvider theme={theme}>
      <FilmStyleProvider style={filmStyle(v.style)}>
        <div className="mx-auto max-w-5xl space-y-6">
          <Link href="/filmiki" className="text-sm text-muted hover:text-foreground">
            ← Wszystkie filmiki
          </Link>
          <Settings v={v} up={up} themeId={theme.id} own={own} />
          <Stepper stage={v.stage} />
          {v.stage === "storyboard" ? (
            <StoryboardStage v={v} profile={profile} up={up} onApprove={approve} />
          ) : (
            <ScenesStage v={v} up={up} generating={generating} fixing={fixing} failed={failed} requestScenes={requestScenes} />
          )}
        </div>
      </FilmStyleProvider>
    </ThemeProvider>
  );
}

function Settings({ v, up, themeId, own }: { v: Video; up: Up; themeId: string; own: readonly Theme[] }) {
  const text =
    (key: "subject" | "level" | "topic" | "context") => (e: React.ChangeEvent<HTMLInputElement>) =>
      up((x) => ({ ...x, [key]: e.target.value }));
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4" aria-label="Ustawienia filmiku">
      <input
        className="w-full bg-transparent font-display text-2xl font-bold outline-none sm:text-[1.75rem]"
        aria-label="Tytuł filmiku"
        placeholder="Tytuł filmiku"
        value={v.title}
        onChange={(e) => up((x) => ({ ...x, title: e.target.value }))}
      />
      <label className="block text-sm font-medium">
        Temat filmiku
        <input className="input mt-1" placeholder="np. funkcja liniowa" value={v.topic} onChange={text("topic")} />
      </label>
      <Fold
        title="Więcej ustawień"
        hint={[v.subject, v.level, v.context].filter(Boolean).join(" · ") || "przedmiot, klasa, kontekst dla AI"}
        testId="settings-more"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            Przedmiot
            <input className="input" value={v.subject} onChange={text("subject")} />
          </label>
          <label className="block text-sm">
            Klasa / poziom
            <input className="input" value={v.level} onChange={text("level")} />
          </label>
        </div>
        <label className="block text-sm">
          Kontekst dla AI (opcjonalnie)
          <input
            className="input"
            placeholder="np. filmik do obejrzenia w domu przed lekcją"
            value={v.context}
            onChange={text("context")}
          />
        </label>
      </Fold>
      <Fold title="Wygląd filmiku" hint={`${filmStyle(v.style).name} · ${themeOf(themeId, own).name}`} testId="settings-look">
        <FilmStylePicker onChange={(id) => up((x) => ({ ...x, style: id }))} />
        <ThemePicker
          label="Kolory"
          value={themeId}
          own={own}
          onChange={(id) => up((x) => ({ ...x, theme: id }))}
          note="Motyw zmienia kolory scen. Motyw na start i własne motywy ustawiasz w profilu."
        />
      </Fold>
    </section>
  );
}

function Stepper({ stage }: { stage: Video["stage"] }) {
  const steps = [
    { label: "Scenariusz", done: stage === "scenes", current: stage === "storyboard" },
    { label: "Sceny", done: false, current: stage === "scenes" },
    { label: "Zapis filmiku", done: false, current: false },
  ];
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="Etapy">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2">
          {i > 0 && <span className="text-muted">→</span>}
          <span
            className={
              s.current
                ? "rounded-full bg-accent px-3 py-1 font-medium text-background"
                : s.done
                  ? "rounded-full border border-ok px-3 py-1 text-ok"
                  : "rounded-full border border-border px-3 py-1 text-muted"
            }
          >
            {s.done ? "✓ " : `${i + 1}. `}
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function StoryboardStage({
  v,
  profile,
  up,
  onApprove,
}: {
  v: Video;
  profile: TeacherProfile;
  up: Up;
  onApprove: () => void;
}) {
  const [count, setCount] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);

  async function proposeStoryboard() {
    setConfirmReplace(false);
    setError("");
    setBusy(true);
    try {
      const drafts = await getProvider().proposeStoryboard({
        topic: v.topic,
        count,
        profile: profileForMaterial(profile, v),
        context: v.context,
      });
      up((x) => ops.setStoryboardFromAi(x, drafts, drafts.map(() => newId())));
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const hasStoryboard = v.storyboard.length > 0;
  return (
    <section className="space-y-4" aria-labelledby="storyboard-heading">
      <div>
        <h2 id="storyboard-heading" className="text-lg font-semibold">
          Scenariusz
        </h2>
        <p className="text-sm text-muted">
          AI proponuje, z jakich scen złożyć filmik. Ułóż scenariusz po swojemu: zmień rodzaj sceny, tytuł, kolejność,
          usuń albo dopisz sceny. Kod scen powstanie dopiero po Twoim zatwierdzeniu.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
        <label className="block text-sm">
          Ile scen?
          <NumberField min={2} max={10} className="input max-w-24" value={count} onChange={(n) => setCount(n ?? count)} />
        </label>
        {confirmReplace ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            To zastąpi obecny scenariusz (także Twoje sceny).
            <button className="btn-primary" onClick={proposeStoryboard}>
              Tak, zaproponuj od nowa
            </button>
            <button className="btn" onClick={() => setConfirmReplace(false)}>
              Anuluj
            </button>
          </div>
        ) : (
          <button
            className="btn-primary"
            disabled={busy || !v.topic.trim()}
            onClick={() => (hasStoryboard ? setConfirmReplace(true) : proposeStoryboard())}
          >
            {busy ? "AI przygotowuje scenariusz…" : hasStoryboard ? "Zaproponuj scenariusz od nowa" : "Poproś AI o scenariusz"}
          </button>
        )}
        {!v.topic.trim() && <span className="text-sm text-muted">Najpierw wpisz temat filmiku.</span>}
      </div>
      {error && <AiError message={error} onRetry={proposeStoryboard} disabled={busy} />}

      <StoryboardEditor
        storyboard={v.storyboard}
        onUpdate={(id, patch) => up((x) => ops.updateStoryboardItem(x, id, patch))}
        onMove={(id, dir) => up((x) => ops.moveStoryboardItem(x, id, dir))}
        onRemove={(id) => up((x) => ops.removeStoryboardItem(x, id))}
        onAdd={() => up((x) => ops.addStoryboardItem(x, newId()))}
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-accent bg-card p-4">
        <button className="btn-primary" disabled={!ops.canApprove(v)} onClick={onApprove}>
          Zatwierdzam scenariusz
        </button>
        <span className="text-sm text-muted">
          {ops.canApprove(v)
            ? "Po zatwierdzeniu AI napisze kod każdej sceny. Każdą obejrzysz i o każdej zdecydujesz osobno."
            : "Scenariusz musi mieć co najmniej jedną scenę, a każda scena tytuł."}
        </span>
      </div>
    </section>
  );
}

function ScenesStage({
  v,
  up,
  generating,
  fixing,
  failed,
  requestScenes,
}: {
  v: Video;
  up: Up;
  generating: string[];
  fixing: string[];
  failed: Record<string, string>;
  requestScenes: (items: StoryboardItem[], base: Video) => void;
}) {
  const s = ops.summary(v);
  /** Punkty bez sceny, których AI właśnie nie pisze (np. po odświeżeniu strony w trakcie pisania). */
  const missing = ops.missingScenes(v).filter((o) => !generating.includes(o.id));

  const from = v.fromPresentation;

  return (
    <section className="space-y-4" aria-labelledby="scenes-heading">
      {/* Filmik z prezentacji jest od razu gotowy do obejrzenia, więc odtwarzacz stoi na samej górze. */}
      {from && (
        <>
          <p className="text-sm text-muted" data-testid="from-presentation">
            Ten filmik powstał ze slajdów prezentacji{" "}
            <Link href={`/prezentacje/${from.id}`} className="text-accent underline">
              {from.title}
            </Link>
            . Chcesz zmienić treść? Najłatwiej poprawić slajd i zrobić filmik jeszcze raz.
          </p>
          <ExportPanel v={v} />
        </>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="scenes-heading" className="text-lg font-semibold">
            Sceny
          </h2>
          <p className="text-sm text-muted" data-testid="scenes-summary">
            W filmiku: {s.kept} z {s.storyboard} ({ops.formatDuration(s.duration)}) · czeka na decyzję: {s.pending}
            {s.stale > 0 && ` · do sprawdzenia: ${s.stale}`}
          </p>
        </div>
        <button className="btn" onClick={() => up(ops.reopenStoryboard)}>
          ← Wróć do scenariusza
        </button>
      </div>

      <p className="text-sm text-muted">
        {from
          ? "Każdy slajd to jedna scena albo kilka, gdy ma dużo tekstu. Scena, do której aplikacja ma uwagi, czeka na Twoją decyzję."
          : "Każda scena to krótki kod, który aplikacja zamienia w animację. Obejrzyj scenę (▶), zajrzyj do kodu, a potem zaakceptuj ją, popraw kod albo odrzuć z uwagą dla AI."}
      </p>

      {missing.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500 bg-card p-4 text-sm"
          data-testid="missing-bar"
        >
          <span>Brakuje scen: {missing.length}.</span>
          <button className="btn-primary" onClick={() => requestScenes(missing, v)}>
            Poproś AI o brakujące sceny
          </button>
        </div>
      )}

      {v.storyboard.map((item, i) => {
        const scene = ops.currentScene(v, item.id);
        return (
          <SceneCard
            key={item.id}
            no={i + 1}
            item={item}
            scene={scene}
            rejectedCount={ops.rejectedScenes(v, item.id).length}
            generating={generating.includes(item.id)}
            fixing={fixing.includes(item.id)}
            onRequest={() => requestScenes([item], v)}
            onAccept={() => scene && up((x) => ops.acceptScene(x, scene.id))}
            onSaveEdit={(d) => scene && up((x) => ops.saveSceneEdit(x, scene.id, d))}
            onReject={(reason) => {
              if (!scene) return;
              const next = ops.rejectScene(v, scene.id, reason);
              up((x) => ops.rejectScene(x, scene.id, reason));
              requestScenes([item], next);
            }}
            onUndo={() => scene && up((x) => ops.undoSceneDecision(x, scene.id))}
            onRevertToAi={() => scene && up((x) => ops.revertSceneToAi(x, scene.id))}
            stale={!!scene && ops.isStale(scene, item)}
            onKeep={() => scene && up((x) => ops.keepSceneForItem(x, scene.id))}
            error={failed[item.id]}
          />
        );
      })}

      {!from && <ExportPanel v={v} />}
    </section>
  );
}

type ExportState =
  | { status: "idle" }
  | { status: "running"; progress: number }
  | { status: "done"; name: string; format: string; mp4: boolean }
  | { status: "error"; message: string };

function ExportPanel({ v }: { v: Video }) {
  const theme = useTheme();
  const style = useFilmStyle();
  const [state, setState] = useState<ExportState>({ status: "idle" });
  const abort = useRef<AbortController | null>(null);
  const parts = useMemo(() => ops.film(v), [v]);
  const specs = useMemo(() => parts.map((f) => f.spec), [parts]);
  /** Sceny w filmiku, które powstały do starszej wersji scenariusza. */
  const staleInFilm = parts.filter((f) => ops.isStale(f.scene, f.item)).length;
  const s = ops.summary(v);
  const left = s.pending + s.missing;

  async function run() {
    const controller = new AbortController();
    abort.current = controller;
    setState({ status: "running", progress: 0 });
    try {
      const { encodeVideo } = await import("@/lib/animation/encode");
      const video = await encodeVideo(specs, {
        palette: theme.colors,
        style,
        signal: controller.signal,
        onProgress: (progress) => setState({ status: "running", progress }),
      });
      const name = `${fileBaseName(v.title, "filmik")}.${video.ext}`;
      saveBlob(video.blob, name);
      setState({ status: "done", name, format: video.format, mp4: video.ext === "mp4" });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setState({ status: "idle" });
        return;
      }
      console.error(err);
      const { VideoExportError } = await import("@/lib/animation/encode");
      setState({
        status: "error",
        message: err instanceof VideoExportError ? err.message : "Nie udało się zapisać filmiku. Spróbuj jeszcze raz.",
      });
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4" data-testid="export-panel">
      <h3 className="font-medium">Zapis filmiku</h3>
      <p className="text-sm text-muted">
        Do filmiku {plural(s.kept, "trafia", "trafiają", "trafia")} {s.kept} {plural(s.kept, "scena", "sceny", "scen")} z Twoją decyzją, w kolejności scenariusza.
        Długość: {ops.formatDuration(s.duration)}. Obraz 1280×720, 30 klatek na sekundę, styl „{style.name}”, motyw „{theme.name}”, na razie bez dźwięku.
        {left > 0 && ` ${left} ${plural(left, "scena bez decyzji nie trafi", "sceny bez decyzji nie trafią", "scen bez decyzji nie trafi")} do filmiku.`}
      </p>
      {staleInFilm > 0 && (
        <p className="text-sm text-amber-700">
          Uwaga: {staleInFilm} {plural(staleInFilm, "scena", "sceny", "scen")} w filmiku{" "}
          {plural(staleInFilm, "powstała", "powstały", "powstało")} do starszej wersji scenariusza.
        </p>
      )}
      {s.invalid > 0 && (
        <p className="text-sm text-red-600">
          {s.invalid}{" "}
          {plural(
            s.invalid,
            "scena ma błędy w kodzie i nie trafi do filmiku.",
            "sceny mają błędy w kodzie i nie trafią do filmiku.",
            "scen ma błędy w kodzie i nie trafi do filmiku.",
          )}
        </p>
      )}
      {specs.length > 0 && (
        <div className="max-w-2xl">
          <ScenePlayer scenes={specs} fades poster="first" label={`Cały filmik: ${v.title}`} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={specs.length === 0 || state.status === "running"} onClick={run}>
          {state.status === "running" ? "Zapisuję filmik…" : "Zapisz filmik (MP4)"}
        </button>
        {state.status === "running" && (
          <>
            <progress className="h-2 w-48 accent-[var(--accent)]" max={1} value={state.progress} aria-label="Postęp zapisu" />
            <span className="text-sm tabular-nums text-muted">{Math.round(state.progress * 100)}%</span>
            <button className="btn" onClick={() => abort.current?.abort()}>
              Przerwij
            </button>
          </>
        )}
      </div>
      {state.status === "done" && (
        <p className="text-sm text-ok" data-testid="export-done">
          Zapisano plik {state.name} ({state.format}).
          {!state.mp4 &&
            " Ta przeglądarka nie zapisuje MP4, więc filmik jest w formacie WebM: otworzysz go w Chrome, Firefoksie albo VLC."}
        </p>
      )}
      {state.status === "error" && <p className="text-sm text-red-600">{state.message}</p>}
    </div>
  );
}
