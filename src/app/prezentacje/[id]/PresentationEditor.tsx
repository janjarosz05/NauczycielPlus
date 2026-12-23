"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { useAutoAsk } from "@/components/bench/useAutoAsk";
import { Workbench } from "@/components/bench/Workbench";
import { ThemeProvider } from "@/components/looks/ThemeContext";
import { COVER, slideEntries } from "@/components/slides/deck";
import { DeckTable } from "@/components/slides/DeckTable";
import { DownloadPanel } from "@/components/slides/DownloadPanel";
import { NotReady } from "@/components/slides/NotReady";
import { OutlinePaper } from "@/components/slides/OutlinePaper";
import { SlidesPanel } from "@/components/slides/SlidesPanel";
import { SlideStage } from "@/components/slides/SlideStage";
import { stripItems } from "@/components/slides/stripItems";
import { SlideStudio } from "@/components/slides/studio/SlideStudio";
import { TopicPanel } from "@/components/slides/TopicPanel";
import { useDownload } from "@/components/slides/useDownload";
import { useOutlineRequest } from "@/components/slides/useOutlineRequest";
import { useSlideRequests, type Up } from "@/components/slides/useSlideRequests";
import { useStudio } from "@/components/slides/useStudio";
import { plural } from "@/lib/pl";
import * as ops from "@/lib/presentations/ops";
import { updatePresentation, usePresentation } from "@/lib/presentations/store";
import { profileOwnThemes, useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";
import { resolveTheme } from "@/lib/themes";
import { titleFromTopic } from "@/lib/title";
import type { Presentation, TeacherProfile } from "@/lib/types";

export function PresentationEditor() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const presentation = usePresentation(id);
  const [profile] = useProfile();

  if (!hydrated) return <p className="p-6 text-muted">Wczytywanie prezentacji…</p>;
  if (!presentation) {
    return (
      <div className="mx-auto max-w-3xl space-y-2 p-6">
        <p>Nie znaleziono tej prezentacji. Prezentacje są zapisane tylko w przeglądarce, w której je utworzono.</p>
        <Link href="/prezentacje" className="text-accent underline">
          Wróć do listy prezentacji
        </Link>
      </div>
    );
  }
  return <Editor p={presentation} profile={profile} />;
}

type StepId = "topic" | "slides" | "file";

function Editor({ p, profile }: { p: Presentation; profile: TeacherProfile }) {
  const up: Up = (fn) => updatePresentation(p.id, fn);
  const approved = p.stage === "slides";
  const [step, setStep] = useState<StepId>(approved ? "slides" : "topic");
  const [chosen, setChosen] = useState<string | null>(null);
  /** Zmiana wraca na telefonie z blatu do panelu. */
  const [returns, setReturns] = useState(0);
  const toPanel = () => setReturns((n) => n + 1);
  const outline = useOutlineRequest(p, profile, up);
  const slides = useSlideRequests(profile, up);
  const studio = useStudio();
  /** Po decyzji (także w edytorze) fokus ma stanąć na następnej propozycji. */
  const decided = useRef(false);
  // Motyw wybrany przy tej prezentacji, a gdy go nie ma, domyślny z profilu.
  const own = profileOwnThemes(profile);
  const theme = resolveTheme(p.theme, profile.theme, own);
  const download = useDownload(p, theme);

  useAutoAsk(() => {
    if (p.stage === "outline" && !p.outline.length) outline.propose();
  });

  const entries = slideEntries(p, slides.generating);
  const summary = ops.summary(p);
  const wanted = studio.id ?? chosen;
  const current =
    wanted === COVER || entries.some((e) => e.id === wanted) ? wanted! : (entries.find((e) => e.state !== "kept") ?? entries[0])?.id ?? COVER;
  const context = `${p.topic}\n${p.context}`;

  function approve() {
    // Konspekt wpisany ręcznie też dostaje tytuł z tematu, zanim powstaną slajdy i plik.
    const withTitle = (x: Presentation) => ({ ...ops.approveOutline(x), title: titleFromTopic(x.title, x.topic) });
    const next = withTitle(p);
    up(withTitle);
    setStep("slides");
    toPanel();
    // O slajdy, które są albo właśnie powstają, nie prosimy drugi raz.
    slides.request(ops.missingSlides(next).filter((o) => !slides.generating.includes(o.id)), next);
  }

  const paper = <OutlinePaper p={p} up={up} busy={outline.busy} onApprove={approve} />;
  const needOutline = (
    <NotReady
      text={
        p.slides.length
          ? "Slajdy i Twoje decyzje czekają. Zatwierdź konspekt, żeby do nich wrócić."
          : p.outline.length
            ? "Najpierw zatwierdź konspekt. Przycisk jest na dole kartki."
            : "Najpierw potrzebny jest konspekt."
      }
      action="Przejdź do konspektu"
      onGo={() => setStep("topic")}
    />
  );

  const view = {
    topic: {
      panel: <TopicPanel p={p} up={up} outline={outline} />,
      stage: paper,
      stageName: "konspekt",
      note: p.outline.length ? `${p.outline.length} ${plural(p.outline.length, "punkt", "punkty", "punktów")}` : undefined,
    },
    slides: {
      panel: approved ? (
        <SlidesPanel
          p={p}
          up={up}
          entries={entries}
          current={current}
          failed={slides.failed}
          onRequest={(entry, base) => slides.request([entry.item], base)}
          editing={!!studio.id}
          decidedRef={decided}
          onSelect={setChosen}
          onEdit={studio.open}
          onDownloadStep={() => setStep("file")}
        />
      ) : (
        needOutline
      ),
      stage: approved ? (
        <SlideStage p={p} entries={entries} current={current} keys={!studio.id} onSelect={setChosen} onEdit={studio.open} />
      ) : (
        paper
      ),
      stageName: approved ? "slajd" : "konspekt",
      note: undefined,
    },
    file: {
      panel: approved ? (
        <DownloadPanel p={p} up={up} theme={theme} own={own} download={download} onSlidesStep={() => setStep("slides")} />
      ) : (
        needOutline
      ),
      stage: approved ? (
        <DeckTable
          p={p}
          entries={entries}
          onOpen={(id) => {
            setChosen(id);
            setStep("slides");
            toPanel();
          }}
        />
      ) : (
        paper
      ),
      stageName: approved ? "wszystkie slajdy" : "konspekt",
      note: undefined,
    },
  }[step];

  return (
    <ThemeProvider theme={theme}>
      <Workbench<StepId>
        area="presentation"
        back={{ href: "/prezentacje", label: "Prezentacje" }}
        title={{ value: p.title, label: "Tytuł prezentacji", onChange: (title) => up((x) => ({ ...x, title })) }}
        meta={["Prezentacja", p.subject, p.level].filter(Boolean).join(" · ")}
        action={
          approved && summary.kept > 0 && step !== "file" ? (
            <button
              type="button"
              className="btn-desk"
              onClick={() => {
                setStep("file");
                toPanel();
              }}
            >
              ↓ Pobierz
            </button>
          ) : undefined
        }
        steps={[
          { id: "topic", label: "Temat", done: approved },
          { id: "slides", label: "Slajdy", done: approved && entries.length > 0 && summary.kept === entries.length, waiting: summary.pending },
          { id: "file", label: "Pobranie" },
        ]}
        step={step}
        stageKey={outline.made ? `${outline.made}` : null}
        onStep={setStep}
        stage={view.stage}
        stageName={view.stageName}
        stageNote={view.note}
        panelKey={returns ? `${returns}` : null}
      >
        {view.panel}
      </Workbench>

      {approved && studio.id && entries.some((e) => e.id === studio.id && e.slide) && (
        <SlideStudio
          entries={entries}
          strip={stripItems(p, entries)}
          openId={studio.id}
          startPart={studio.part}
          context={context}
          onOpen={studio.go}
          onClose={(select) => {
            setChosen(select);
            studio.close();
          }}
          onDraft={(id, draft) => up((x) => ops.updateSlideDraft(x, id, draft))}
          onAccept={(id, draft) => {
            up((x) => ops.saveSlideEdit(x, id, draft));
            decided.current = true;
            toPanel();
          }}
        />
      )}
    </ThemeProvider>
  );
}
