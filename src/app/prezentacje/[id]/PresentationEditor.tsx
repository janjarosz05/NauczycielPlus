"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { AiError } from "@/components/AiError";
import { NumberField } from "@/components/NumberField";
import { OutlineEditor } from "@/components/slides/OutlineEditor";
import { SlideCard } from "@/components/slides/SlideCard";
import { ThemeProvider, useTheme } from "@/components/looks/ThemeContext";
import { Fold } from "@/components/Fold";
import { ThemePicker } from "@/components/looks/ThemePicker";
import { CoverPreview } from "@/components/slides/SlidePreview";
import { SlideStudio } from "@/components/slides/studio/SlideStudio";
import { getProvider } from "@/lib/ai";
import { aiErrorMessage } from "@/lib/ai/errors";
import { profileForMaterial } from "@/lib/ai/protocol";
import { newId } from "@/lib/collection";
import { downloadPresentation } from "@/lib/export/download";
import { plural } from "@/lib/pl";
import * as ops from "@/lib/presentations/ops";
import { updatePresentation, usePresentation } from "@/lib/presentations/store";
import { profileOwnThemes, useProfile } from "@/lib/profile";
import { resolveTheme, themeOf, type Theme } from "@/lib/themes";
import { useHydrated } from "@/lib/store";
import { videoFromPresentation } from "@/lib/videos/fromPresentation";
import { addVideo } from "@/lib/videos/store";
import type { OutlineItem, Presentation, TeacherProfile } from "@/lib/types";

export function PresentationEditor() {
  const { id } = useParams<{ id: string }>();
  const hydrated = useHydrated();
  const presentation = usePresentation(id);
  const [profile] = useProfile();

  if (!hydrated) return <p className="mx-auto max-w-4xl text-muted">Wczytywanie prezentacji…</p>;
  if (!presentation) {
    return (
      <div className="mx-auto max-w-3xl space-y-2">
        <p>Nie znaleziono tej prezentacji. Prezentacje są zapisane tylko w przeglądarce, w której je utworzono.</p>
        <Link href="/prezentacje" className="text-accent underline">
          Wróć do listy prezentacji
        </Link>
      </div>
    );
  }
  return <Editor p={presentation} profile={profile} />;
}

type Up = (fn: (p: Presentation) => Presentation) => void;

function Editor({ p, profile }: { p: Presentation; profile: TeacherProfile }) {
  const up: Up = (fn) => updatePresentation(p.id, fn);
  const [generating, setGenerating] = useState<string[]>([]);
  /** Błędy ostatniej próby dla punktu konspektu (itemId -> komunikat). */
  const [failed, setFailed] = useState<Record<string, string>>({});

  /** Prosi AI o propozycje slajdów dla wskazanych punktów konspektu (każdy osobno, równolegle). */
  async function requestSlides(items: OutlineItem[], base: Presentation) {
    const ids = items.map((o) => o.id);
    setGenerating((g) => [...g, ...ids]);
    setFailed((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !ids.includes(k))));
    await Promise.all(
      items.map(async (item) => {
        try {
          const draft = await getProvider().proposeSlide({
            topic: base.topic,
            item,
            outline: base.outline,
            index: base.outline.findIndex((o) => o.id === item.id),
            profile: profileForMaterial(profile, base),
            context: base.context,
            rejected: ops.rejectedSlides(base, item.id).map((s) => ({ draft: s.draft, reason: s.rejectionReason })),
          });
          up((x) => ops.addSlide(x, ops.newSlideProposal(newId(), item.id, draft)));
        } catch (err) {
          setFailed((f) => ({ ...f, [item.id]: aiErrorMessage(err) }));
        } finally {
          setGenerating((g) => g.filter((x) => x !== item.id));
        }
      }),
    );
  }

  function approve() {
    const next = ops.approveOutline(p);
    up(ops.approveOutline);
    requestSlides(ops.missingSlides(next), next);
  }

  // Motyw wybrany przy tej prezentacji, a gdy go nie ma, domyślny z profilu.
  const own = profileOwnThemes(profile);
  const theme = resolveTheme(p.theme, profile.theme, own);

  return (
    <ThemeProvider theme={theme}>
      <div className="mx-auto max-w-4xl space-y-6">
        <Link href="/prezentacje" className="text-sm text-muted hover:text-foreground">
          ← Wszystkie prezentacje
        </Link>
        <Settings p={p} up={up} themeId={theme.id} own={own} />
        <Stepper stage={p.stage} />
        {p.stage === "outline" ? (
          <OutlineStage p={p} profile={profile} up={up} onApprove={approve} />
        ) : (
          <SlidesStage p={p} up={up} generating={generating} failed={failed} requestSlides={requestSlides} />
        )}
      </div>
    </ThemeProvider>
  );
}

function Settings({ p, up, themeId, own }: { p: Presentation; up: Up; themeId: string; own: readonly Theme[] }) {
  const text =
    (key: "subject" | "level" | "topic" | "context") => (e: React.ChangeEvent<HTMLInputElement>) =>
      up((x) => ({ ...x, [key]: e.target.value }));
  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4" aria-label="Ustawienia prezentacji">
      <input
        className="w-full bg-transparent font-display text-2xl font-bold outline-none sm:text-[1.75rem]"
        aria-label="Tytuł prezentacji"
        placeholder="Tytuł prezentacji"
        value={p.title}
        onChange={(e) => up((x) => ({ ...x, title: e.target.value }))}
      />
      <label className="block text-sm font-medium">
        Temat lekcji
        <input className="input mt-1" placeholder="np. fotosynteza" value={p.topic} onChange={text("topic")} />
      </label>
      <Fold
        title="Więcej ustawień"
        hint={[p.subject, p.level, p.context].filter(Boolean).join(" · ") || "przedmiot, klasa, kontekst dla AI"}
        testId="settings-more"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            Przedmiot
            <input className="input" value={p.subject} onChange={text("subject")} />
          </label>
          <label className="block text-sm">
            Klasa / poziom
            <input className="input" value={p.level} onChange={text("level")} />
          </label>
        </div>
        <label className="block text-sm">
          Kontekst dla AI (opcjonalnie)
          <input
            className="input"
            placeholder="np. lekcja powtórzeniowa przed sprawdzianem"
            value={p.context}
            onChange={text("context")}
          />
        </label>
      </Fold>
      <Fold title="Wygląd prezentacji" hint={themeOf(themeId, own).name} testId="settings-look">
        <ThemePicker
          label="Wygląd prezentacji"
          value={themeId}
          own={own}
          onChange={(id) => up((x) => ({ ...x, theme: id }))}
          note="Motyw zmienia kolory, krój pisma i ozdobę slajdów. Treść zostaje ta sama. Motyw na start i własne motywy ustawiasz w profilu."
        />
      </Fold>
    </section>
  );
}

function Stepper({ stage }: { stage: Presentation["stage"] }) {
  const steps = [
    { label: "Konspekt", done: stage === "slides", current: stage === "outline" },
    { label: "Slajdy", done: false, current: stage === "slides" },
    { label: "Eksport", done: false, current: false },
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

function OutlineStage({
  p,
  profile,
  up,
  onApprove,
}: {
  p: Presentation;
  profile: TeacherProfile;
  up: Up;
  onApprove: () => void;
}) {
  const [count, setCount] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmReplace, setConfirmReplace] = useState(false);

  async function proposeOutline() {
    setConfirmReplace(false);
    setError("");
    setBusy(true);
    try {
      const drafts = await getProvider().proposeOutline({
        topic: p.topic,
        count,
        profile: profileForMaterial(profile, p),
        context: p.context,
      });
      up((x) => ops.setOutlineFromAi(x, drafts, drafts.map(() => newId())));
    } catch (err) {
      setError(aiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const hasOutline = p.outline.length > 0;
  return (
    <section className="space-y-4" aria-labelledby="outline-heading">
      <div>
        <h2 id="outline-heading" className="text-lg font-semibold">
          Konspekt
        </h2>
        <p className="text-sm text-muted">
          AI proponuje konspekt. Ułóż go po swojemu: popraw tytuły, zmień kolejność, usuń albo dopisz punkty. Slajdy
          powstaną dopiero po Twoim zatwierdzeniu.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-4">
        <label className="block text-sm">
          Ile slajdów z treścią?
          <NumberField
            min={1}
            max={15}
            className="input max-w-24"
            value={count}
            onChange={(n) => setCount(n ?? count)}
          />
        </label>
        {confirmReplace ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            To zastąpi obecny konspekt (także Twoje punkty).
            <button className="btn-primary" onClick={proposeOutline}>
              Tak, zaproponuj od nowa
            </button>
            <button className="btn" onClick={() => setConfirmReplace(false)}>
              Anuluj
            </button>
          </div>
        ) : (
          <button
            className="btn-primary"
            disabled={busy || !p.topic.trim()}
            onClick={() => (hasOutline ? setConfirmReplace(true) : proposeOutline())}
          >
            {busy ? "AI przygotowuje konspekt…" : hasOutline ? "Zaproponuj konspekt od nowa" : "Poproś AI o konspekt"}
          </button>
        )}
        {!p.topic.trim() && <span className="text-sm text-muted">Najpierw wpisz temat lekcji.</span>}
      </div>
      {error && <AiError message={error} onRetry={proposeOutline} disabled={busy} />}

      {hasOutline && (
        <div className="rounded-lg border border-border bg-background p-3 text-sm text-muted">
          Slajd 1 to slajd tytułowy. Powstaje automatycznie z tytułu prezentacji, przedmiotu i poziomu.
        </div>
      )}

      <OutlineEditor
        outline={p.outline}
        onUpdate={(id, patch) => up((x) => ops.updateOutlineItem(x, id, patch))}
        onMove={(id, dir) => up((x) => ops.moveOutlineItem(x, id, dir))}
        onRemove={(id) => up((x) => ops.removeOutlineItem(x, id))}
        onAdd={() => up((x) => ops.addOutlineItem(x, newId()))}
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-accent bg-card p-4">
        <button className="btn-primary" disabled={!ops.canApprove(p)} onClick={onApprove}>
          Zatwierdzam konspekt
        </button>
        <span className="text-sm text-muted">
          {ops.canApprove(p)
            ? "Po zatwierdzeniu AI zaproponuje treść każdego slajdu. O każdym zdecydujesz osobno."
            : "Konspekt musi mieć co najmniej jeden punkt, a każdy punkt tytuł."}
        </span>
      </div>
    </section>
  );
}

function SlidesStage({
  p,
  up,
  generating,
  failed,
  requestSlides,
}: {
  p: Presentation;
  up: Up;
  generating: string[];
  failed: Record<string, string>;
  requestSlides: (items: OutlineItem[], base: Presentation) => void;
}) {
  const s = ops.summary(p);
  const subtitle = [p.subject, p.level].filter(Boolean).join(" · ");
  const studio = useStudio();
  const items = p.outline.map((o, i) => ({ id: o.id, no: i + 2, title: o.title, slide: ops.currentSlide(p, o.id) }));

  return (
    <section className="space-y-4" aria-labelledby="slides-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="slides-heading" className="text-lg font-semibold">
            Slajdy
          </h2>
          <p className="text-sm text-muted" data-testid="slides-summary">
            W prezentacji: {s.kept} z {s.outline} · czeka na decyzję: {s.pending}
          </p>
          <p className="text-sm text-muted">Kliknij dowolny tekst na slajdzie, żeby otworzyć edytor i od razu go poprawić.</p>
        </div>
        <button className="btn" onClick={() => up(ops.reopenOutline)}>
          ← Wróć do konspektu
        </button>
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-card p-4">
        <div className="text-xs">
          <strong className="text-sm">Slajd 1.</strong> <span className="text-muted">Slajd tytułowy</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <CoverPreview title={p.title || "Prezentacja"} subtitle={subtitle} />
          <p className="text-sm text-muted">
            Powstaje automatycznie z tytułu prezentacji, przedmiotu i poziomu, nie z AI. Zmienisz go w ustawieniach
            powyżej.
          </p>
        </div>
      </div>

      {p.outline.map((item, i) => {
        const slide = ops.currentSlide(p, item.id);
        return (
          <SlideCard
            key={item.id}
            no={i + 2}
            item={item}
            slide={slide}
            rejectedCount={ops.rejectedSlides(p, item.id).length}
            context={`${p.topic}\n${p.context}`}
            generating={generating.includes(item.id)}
            error={failed[item.id]}
            onRequest={() => requestSlides([item], p)}
            onAccept={() => slide && up((x) => ops.acceptSlide(x, slide.id))}
            onEdit={(part) => studio.open(item.id, part)}
            onReject={(reason) => {
              if (!slide) return;
              const next = ops.rejectSlide(p, slide.id, reason);
              up((x) => ops.rejectSlide(x, slide.id, reason));
              requestSlides([item], next);
            }}
            onUndo={() => slide && up((x) => ops.undoSlideDecision(x, slide.id))}
            onRevertToAi={() => slide && up((x) => ops.revertSlideToAi(x, slide.id))}
          />
        );
      })}

      <ExportPanel p={p} />

      {studio.id && items.some((i) => i.id === studio.id && i.slide) && (
        <SlideStudio
          items={items}
          openId={studio.id}
          startPart={studio.part}
          context={`${p.topic}\n${p.context}`}
          onOpen={studio.go}
          onClose={studio.close}
          onDraft={(id, draft) => up((x) => ops.updateSlideDraft(x, id, draft))}
          onAccept={(id, draft) => up((x) => ops.saveSlideEdit(x, id, draft))}
        />
      )}
    </section>
  );
}

/**
 * Otwarty slajd jest w adresie (?slajd=…), więc „Wstecz” w przeglądarce zamyka edytor, a nie całą prezentację,
 * i odświeżenie strony wraca w to samo miejsce.
 */
function useStudio() {
  const id = useSearchParams().get("slajd");
  const [part, setPart] = useState<string | null>(null);
  /** Edytor otwarty przyciskiem ma swój wpis w historii. Otwarty prosto z adresu go nie ma. */
  const pushed = useRef(false);
  const url = (slide: string) => `?slajd=${encodeURIComponent(slide)}`;
  return {
    id,
    part,
    open(slide: string, at?: string) {
      setPart(at ?? null);
      pushed.current = true;
      window.history.pushState(null, "", url(slide));
    },
    go(slide: string) {
      setPart(null);
      window.history.replaceState(null, "", url(slide));
    },
    close() {
      if (pushed.current) window.history.back();
      else window.history.replaceState(null, "", window.location.pathname);
      pushed.current = false;
    },
  };
}

function ExportPanel({ p }: { p: Presentation }) {
  const theme = useTheme();
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const s = ops.summary(p);
  const left = s.pending + s.missing;
  const own = ops.deck(p).some(({ slide }) => {
    const { looks, extras } = slide.draft;
    return !!extras?.length || Object.keys(looks ?? {}).length > 0;
  });

  async function run() {
    setRunning(true);
    setError("");
    try {
      await downloadPresentation(p, theme);
    } catch (err) {
      console.error(err);
      setError("Nie udało się utworzyć pliku. Spróbuj jeszcze raz.");
    } finally {
      setRunning(false);
    }
  }

  function makeVideo() {
    // Filmik jest osobnym materiałem: poprawki w nim nie zmieniają prezentacji i odwrotnie.
    const video = addVideo(videoFromPresentation({ ...p, theme: theme.id }, newId, Date.now()));
    router.push(`/filmiki/${video.id}`);
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-4">
      <h3 className="font-medium">Eksport</h3>
      <p className="text-sm text-muted">
        Do pliku trafia slajd tytułowy i {s.kept} {plural(s.kept, "slajd", "slajdy", "slajdów")} z Twoją decyzją, w
        kolejności konspektu, w motywie „{theme.name}”. Notatki dla Ciebie trafiają do notatek prelegenta.
        {left > 0 && ` ${left} ${plural(left, "slajd bez decyzji nie trafi", "slajdy bez decyzji nie trafią", "slajdów bez decyzji nie trafi")} do pliku.`}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={s.kept === 0 || running} onClick={run}>
          {running ? "Tworzę plik…" : "Pobierz PowerPoint (PPTX)"}
        </button>
        <button className="btn" disabled={s.kept === 0} onClick={makeVideo}>
          Zrób filmik z tej prezentacji
        </button>
      </div>
      <p className="text-sm text-muted">
        Filmik to te same slajdy, tylko w ruchu: daty i etapy pojawiają się po kolei, a przy pytaniu jest czas do
        namysłu. Składa go aplikacja, bez AI. Najpierw go obejrzysz, a potem zapiszesz jako plik wideo (na razie bez dźwięku).
        {own && " Własne ramki, strzałki i kolory z edytora slajdu zostają w prezentacji, do filmiku nie przechodzą."}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
