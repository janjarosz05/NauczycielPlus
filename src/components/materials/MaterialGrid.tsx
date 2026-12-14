"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { IconExam, IconFilm, IconMore, IconSlides } from "@/components/shell/icons";
import { useDismiss } from "@/components/shell/useDismiss";
import { KIND_LABELS, type Material, type MaterialKind } from "@/lib/materials";
import { ago } from "@/lib/pl";
import { MaterialThumb } from "./MaterialThumb";
import { useNow } from "./useMaterials";

export const KIND_ICON: Record<MaterialKind, (p: { className?: string }) => React.ReactNode> = {
  exam: IconExam,
  presentation: IconSlides,
  video: IconFilm,
};

/** Siatka materiałów z miniaturami. Z `onDelete`: przy każdym menu „⋮” z usuwaniem po potwierdzeniu. */
export function MaterialGrid({
  items,
  onDelete,
  showKind = true,
}: {
  items: Material[];
  onDelete?: (m: Material) => void;
  showKind?: boolean;
}) {
  return (
    <ul className="grid gap-x-5 gap-y-8 [grid-template-columns:repeat(auto-fill,minmax(15.5rem,1fr))]" data-testid="material-grid">
      {items.map((m) => (
        <MaterialTile key={`${m.kind}-${m.id}`} m={m} onDelete={onDelete} showKind={showKind} />
      ))}
    </ul>
  );
}

function MaterialTile({ m, onDelete, showKind }: { m: Material; onDelete?: (m: Material) => void; showKind: boolean }) {
  const now = useNow();
  const Icon = KIND_ICON[m.kind];
  return (
    <li className="tile relative" data-testid="material">
      <MaterialThumb m={m} />
      <div className="mt-3 flex gap-3">
        <span
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground"
          aria-hidden
        >
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          {/* Link rozciąga się na całą kafelkę (miniaturę też), więc w kafelce jest jedno miejsce do kliknięcia. */}
          <Link href={m.href} className="after:absolute after:inset-0 after:rounded-[0.9rem] focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-4 focus-visible:after:outline-[var(--pen)]">
            <h3 className="line-clamp-2 text-[1.05rem] leading-snug font-bold">{m.title}</h3>
          </Link>
          <p className="mt-0.5 truncate text-sm text-muted">
            {showKind ? `${KIND_LABELS[m.kind].one} · ` : ""}
            {m.where}
          </p>
          <p className="truncate text-sm text-muted">
            {m.stage}
            {now > 0 && ` · ${ago(m.updatedAt, now)}`}
          </p>
        </div>
        {onDelete && <MoreMenu m={m} onDelete={onDelete} />}
      </div>
    </li>
  );
}

function MoreMenu({ m, onDelete }: { m: Material; onDelete: (m: Material) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(box, open, close);

  return (
    <div ref={box} className="relative z-10 -mr-2 shrink-0">
      <button
        ref={button}
        type="button"
        className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-card-sunk hover:text-foreground"
        aria-label={`Więcej: ${m.title}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <IconMore className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute top-10 right-0 w-64 space-y-3 rounded-xl border border-border bg-card p-3 text-sm shadow-[var(--shadow-lift)]">
          <p>
            Usunąć „{m.title}” na zawsze? Zniknie z tej przeglądarki.
          </p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-danger" onClick={() => onDelete(m)}>
              Tak, usuń
            </button>
            <button type="button" className="btn" onClick={() => close(true)} autoFocus>
              Nie
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
