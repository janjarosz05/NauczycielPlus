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

interface Actions {
  onCopy: (m: Material) => void;
  onDelete: (m: Material) => void;
}

/** Siatka materiałów z miniaturami. Z `actions`: przy każdym menu „⋮” z kopią i usuwaniem po potwierdzeniu. */
export function MaterialGrid({
  items,
  actions,
  showKind = true,
}: {
  items: Material[];
  actions?: Actions;
  showKind?: boolean;
}) {
  return (
    <ul className="grid gap-x-5 gap-y-8 [grid-template-columns:repeat(auto-fill,minmax(18rem,1fr))]" data-testid="material-grid">
      {items.map((m) => (
        <MaterialTile key={`${m.kind}-${m.id}`} m={m} actions={actions} showKind={showKind} />
      ))}
    </ul>
  );
}

function MaterialTile({ m, actions, showKind }: { m: Material; actions?: Actions; showKind: boolean }) {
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
        {actions && <MoreMenu m={m} {...actions} />}
      </div>
    </li>
  );
}

function MoreMenu({ m, onCopy, onDelete }: { m: Material } & Actions) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
        onClick={() => {
          setOpen((o) => !o);
          setDeleting(false);
        }}
      >
        <IconMore className="h-5 w-5" />
      </button>
      {open && !deleting && (
        <div className="absolute top-10 right-0 w-52 rounded-xl border border-border bg-card p-1.5 text-sm shadow-[var(--shadow-lift)]">
          <button
            type="button"
            className="flex min-h-10 w-full items-center rounded-lg px-3 text-left hover:bg-card-sunk"
            autoFocus
            onClick={() => {
              onCopy(m);
              close(true);
            }}
          >
            Zrób kopię
          </button>
          <button type="button" className="flex min-h-10 w-full items-center rounded-lg px-3 text-left hover:bg-card-sunk" onClick={() => setDeleting(true)}>
            Usuń…
          </button>
        </div>
      )}
      {open && deleting && (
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
