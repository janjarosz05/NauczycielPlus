/**
 * Wszystkie materiały nauczyciela (klasówki, prezentacje, filmiki) w jednym kształcie,
 * żeby strona startowa, listy i przewodnik pokazywały je tak samo: miniatura, tytuł,
 * ile czeka na decyzję i jak daleko jest praca („tu skończyłeś”).
 */
import * as exams from "./exams/ops";
import { plural } from "./pl";
import * as presentations from "./presentations/ops";
import type { Theme } from "./themes";
import type { Exam, Presentation, Video } from "./types";
import * as videos from "./videos/ops";

export type MaterialKind = "exam" | "presentation" | "video";

export const KIND_LABELS: Record<MaterialKind, { one: string; many: string; none: string; href: string }> = {
  exam: { one: "Klasówka", many: "Klasówki", none: "żadnej klasówki", href: "/klasowki" },
  presentation: { one: "Prezentacja", many: "Prezentacje", none: "żadnej prezentacji", href: "/prezentacje" },
  video: { one: "Filmik", many: "Filmiki", none: "żadnego filmiku", href: "/filmiki" },
};

export interface Material {
  kind: MaterialKind;
  id: string;
  href: string;
  title: string;
  /** Przedmiot i poziom, np. „biologia · 7 klasa SP”. */
  where: string;
  /** Stan pracy jednym zdaniem, np. „2 zadania, 4 pkt”. */
  stage: string;
  /** Napis w rogu miniatury (jak długość filmu): punkty, liczba slajdów, czas filmiku. */
  badge: string;
  /** Ile propozycji AI czeka na decyzję nauczyciela. */
  pending: number;
  /** Ile pracy za nauczycielem, od 0 do 1: decyzje podjęte wobec wszystkich, o których trzeba zdecydować. */
  progress: number;
  /** Na miniaturę klasówki: ile zadań jest na kartce. */
  lines: number;
  /** Motyw (prezentacje i filmiki), żeby miniatura wyglądała jak sam materiał. */
  theme?: Theme;
  updatedAt: number;
}

const whereOf = (d: { subject: string; level: string }) => [d.subject, d.level].filter(Boolean).join(" · ") || "bez przedmiotu";
const ratio = (done: number, all: number) => (all > 0 ? Math.min(1, Math.max(0, done / all)) : 0);

export function examMaterial(e: Exam): Material {
  const s = exams.summary(e);
  const fromAi = e.items.filter((p) => !exams.isOwn(p)).length;
  return {
    kind: "exam",
    id: e.id,
    href: `/klasowki/${e.id}`,
    title: e.title || "Bez tytułu",
    where: whereOf(e),
    stage: `${s.kept} ${plural(s.kept, "zadanie", "zadania", "zadań")}, ${s.points} pkt`,
    badge: `${s.points} pkt`,
    pending: s.pending,
    progress: ratio(fromAi - s.pending, fromAi),
    lines: s.kept,
    updatedAt: e.updatedAt,
  };
}

export function presentationMaterial(p: Presentation, theme?: Theme): Material {
  const s = presentations.summary(p);
  const outline = p.stage === "outline";
  return {
    kind: "presentation",
    id: p.id,
    href: `/prezentacje/${p.id}`,
    title: p.title || "Bez tytułu",
    where: whereOf(p),
    stage: outline
      ? `konspekt: ${s.outline} ${plural(s.outline, "punkt", "punkty", "punktów")}`
      : `zaakceptowano ${s.kept} z ${s.outline} ${plural(s.outline, "slajdu", "slajdów", "slajdów")}`,
    badge: `${s.kept} ${plural(s.kept, "slajd", "slajdy", "slajdów")}`,
    pending: s.pending,
    progress: outline ? 0 : ratio(s.outline - s.pending - s.missing, s.outline),
    lines: s.kept,
    theme,
    updatedAt: p.updatedAt,
  };
}

export function videoMaterial(v: Video, theme?: Theme): Material {
  const s = videos.summary(v);
  const storyboard = v.stage === "storyboard";
  return {
    kind: "video",
    id: v.id,
    href: `/filmiki/${v.id}`,
    title: v.title || "Bez tytułu",
    where: whereOf(v),
    stage: storyboard
      ? `scenariusz: ${s.storyboard} ${plural(s.storyboard, "scena", "sceny", "scen")}`
      : `zaakceptowano ${s.kept} z ${s.storyboard} ${plural(s.storyboard, "sceny", "scen", "scen")}`,
    badge: videos.formatDuration(s.duration),
    pending: s.pending,
    progress: storyboard ? 0 : ratio(s.storyboard - s.pending - s.missing, s.storyboard),
    lines: s.kept,
    theme,
    updatedAt: v.updatedAt,
  };
}

/** Od ostatnio zmienianego. */
export const byRecent = (a: Material, b: Material) => b.updatedAt - a.updatedAt;
