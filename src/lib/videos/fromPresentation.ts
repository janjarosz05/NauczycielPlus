/**
 * Filmik z gotowej prezentacji: logika (nie AI) zamienia slajdy zaakceptowane przez nauczyciela na sceny.
 *
 * Każda scena przechodzi ten sam parser co sceny pisane ręcznie, więc zawsze da się ją pokazać i zapisać.
 * Treść się nie zmienia i nic nie znika: gdy slajd ma za dużo tekstu na jedną scenę, robią się z niego dwie.
 */
import { parseScene, printScene } from "../animation/code";
import { minDuration } from "../animation/render";
import { readingDuration, readingTempo } from "../animation/reading";
import { defaultDuration, type SceneContent, type SceneSpec } from "../animation/scene";
import { checkScene, countChecks } from "../animation/truth";
import { quoted, readSlide, type SlideBody } from "../presentations/layouts";
import { deck } from "../presentations/ops";
import type { Presentation, SceneProposal, StoryboardItem, Video } from "../types";

/** Dłuższa scena z samym tekstem męczy, więc dzielimy ją na dwie. */
const LONGEST = 24;

/** Scena gotowa do pokazania albo null, gdy się nie mieści (tekst, liczba elementów) lub trwałaby za długo. */
function scene(content: SceneContent): SceneSpec | null {
  if (readingDuration(content) > LONGEST) return null;
  const duration = Math.max(defaultDuration(content), minDuration(content));
  const r = parseScene(printScene({ ...content, duration } as SceneSpec));
  return r.ok ? r.scene : null;
}

const one = (s: string) => s.replace(/\s+/g, " ").trim();

/** Dzieli tekst mniej więcej w połowie: po zdaniu, po przecinku albo przynajmniej między słowami. */
function halves(text: string): [string, string] | null {
  const middle = text.length / 2;
  for (const sign of [/[.!?;]\s+/g, /,\s+/g, /\s+/g]) {
    const cuts = [...text.matchAll(sign)].map((m) => m.index + m[0].length).filter((k) => k > text.length * 0.2 && k < text.length * 0.8);
    if (!cuts.length) continue;
    const at = cuts.reduce((a, b) => (Math.abs(b - middle) < Math.abs(a - middle) ? b : a));
    return [text.slice(0, at).trim(), text.slice(at).trim()];
  }
  return text.length > 1 ? [text.slice(0, Math.ceil(middle)), text.slice(Math.ceil(middle))] : null;
}

/** Tytuł sceny: długi skracamy na granicy słowa (pełny zostaje na slajdzie). */
function heading(title: string, max = 70): string {
  const t = one(title);
  if (t.length <= max) return t;
  return `${t.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/** Lista punktów w jednej scenie albo w kilku, gdy jest ich za dużo. */
function points(title: string, items: string[], caption?: string): SceneSpec[] {
  const list = items.map(one).filter(Boolean);
  if (!list.length) return [];
  const whole = scene({ kind: "punkty", title: title || undefined, items: list, caption });
  if (whole) return [whole];
  if (list.length > 1) {
    const k = Math.ceil(list.length / 2);
    return [...points(title, list.slice(0, k)), ...points(title, list.slice(k), caption)];
  }
  const parts = halves(list[0]);
  return parts ? [...points(title, [parts[0]]), ...points(title, [parts[1]], caption)] : [];
}

/** Pytanie bez odpowiedzi: plansza na cały ekran, a długie pytanie jako punkt. */
function openQuestion(title: string, question: string): SceneSpec[] {
  const s = scene({ kind: "plansza", title: one(question), subtitle: "Zatrzymaj filmik i porozmawiajcie." });
  return s ? [s] : points(title, [question]);
}

function fromBody(title: string, b: SlideBody): SceneSpec[] {
  switch (b.layout) {
    case "os-czasu": {
      const s = scene({ kind: "os-czasu", title, events: b.events });
      return s ? [s] : points(title, b.events.map((e) => `${e.date}: ${e.label}`));
    }
    case "schemat": {
      const s = scene({ kind: "schemat", title, items: b.items });
      return s ? [s] : points(title, b.items);
    }
    case "porownanie":
      return [
        ...points(heading(`${title}: ${b.left}`), b.rows.map((r) => r[0])),
        ...points(heading(`${title}: ${b.right}`), b.rows.map((r) => r[1])),
      ];
    case "cytat": {
      const quote = quoted(one(b.quote));
      const source = one(b.source).slice(0, 110) || undefined;
      // Krótki cytat na cały ekran, dłuższy jako tekst pod tytułem slajdu.
      const big = scene({ kind: "plansza", title: quote, subtitle: source });
      return [
        ...(big ? [big] : points(title, [quote], source)),
        ...(b.question ? openQuestion(title, b.question) : []),
      ];
    }
    case "pytanie": {
      if (!b.options.length) return openQuestion(title, b.question);
      const s = b.answer >= 0 ? scene({ kind: "pytanie", question: b.question, options: b.options, answer: b.answer }) : null;
      return s ? [s] : [...openQuestion(title, b.question), ...points(title, b.options)];
    }
    default:
      return points(title, b.items);
  }
}

export interface SlideScene {
  spec: SceneSpec;
  /** Numer slajdu w pliku PowerPoint (1 to slajd tytułowy). */
  slide: number;
  title: string;
  goal: string;
}

/** Sceny ze slajdu tytułowego i ze wszystkich slajdów z decyzją nauczyciela, w kolejności konspektu. */
export function scenesFromPresentation(p: Presentation): SlideScene[] {
  const name = heading(p.title.trim() || "Prezentacja", 88);
  const subtitle = [p.subject, p.level].map(one).filter(Boolean).join(" · ").slice(0, 110);
  const cover = scene({ kind: "plansza", title: name, subtitle: subtitle || undefined });
  return [
    ...(cover ? [{ spec: cover, slide: 1, title: name, goal: "" }] : []),
    ...deck(p).flatMap(({ item, slide }, i) => {
      const title = heading(slide.draft.title);
      const specs = fromBody(title, readSlide(slide.draft));
      return specs.map((spec, n) => ({
        spec,
        slide: i + 2,
        title: specs.length > 1 ? `${title || item.title} (${n + 1} z ${specs.length})` : title || item.title,
        goal: item.goal,
      }));
    }),
  ];
}

/**
 * Gotowy filmik. O treści nauczyciel zdecydował już na slajdach, więc sceny od razu są w filmiku,
 * a na decyzję czekają tylko te, do których kontrola ma uwagi (np. daty nie po kolei).
 */
export function videoFromPresentation(p: Presentation, newId: () => string, now: number): Video {
  const storyboard: StoryboardItem[] = [];
  const scenes: SceneProposal[] = [];
  for (const s of scenesFromPresentation(p)) {
    const item: StoryboardItem = { id: newId(), kind: s.spec.kind, title: s.title, goal: s.goal, source: "teacher" };
    const draft = { code: printScene(s.spec), rationale: `Aplikacja złożyła tę scenę ze slajdu ${s.slide}. Treść jest taka sama jak na slajdzie.` };
    const doubts = countChecks(checkScene(s.spec)).problem > 0 || readingTempo(s.spec).tooFast;
    storyboard.push(item);
    scenes.push({
      id: newId(),
      itemId: item.id,
      draft,
      original: draft,
      decision: doubts ? "pending" : "accepted",
      source: "teacher",
      forItem: { kind: item.kind, title: item.title, goal: item.goal },
      fromSlide: s.slide,
    });
  }
  return {
    id: newId(),
    title: p.title,
    subject: p.subject,
    level: p.level,
    topic: p.topic,
    context: p.context,
    stage: "scenes",
    storyboard,
    scenes,
    ...(p.theme ? { theme: p.theme } : {}),
    fromPresentation: { id: p.id, title: p.title },
    createdAt: now,
    updatedAt: now,
  };
}
