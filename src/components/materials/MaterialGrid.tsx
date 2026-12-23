"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { focusOn } from "@/components/bench/focus";
import { IconMore } from "@/components/shell/icons";
import { useDismiss } from "@/components/shell/useDismiss";
import { KIND_LABELS, type Material } from "@/lib/materials";
import { ago, plural } from "@/lib/pl";
import { MaterialShape } from "./MaterialShape";
import { useNow } from "./useMaterials";

interface Actions {
  onCopy: (m: Material) => void;
  onDelete: (m: Material) => void;
}

/** Materiały ułożone na blacie, na wspólnej linii. Z `actions`: przy każdym menu „⋮” z kopią i usuwaniem. */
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
    <ul className="desk-items" data-testid="material-grid">
      {items.map((m) => (
        <MaterialItem key={`${m.kind}-${m.id}`} m={m} actions={actions} showKind={showKind} />
      ))}
    </ul>
  );
}

function MaterialItem({ m, actions, showKind }: { m: Material; actions?: Actions; showKind: boolean }) {
  const now = useNow();
  return (
    <li className="desk-item" data-kind={m.kind} data-testid="material">
      <div className="desk-spot">
        <MaterialShape m={m} />
      </div>
      <div className="desk-text">
        {/* Link rozciąga się na całą rzecz (kartkę też), więc jest jedno miejsce do kliknięcia. */}
        <Link href={m.href} className="desk-link">
          <h3 className="line-clamp-2 text-base leading-snug font-bold break-words">{m.title}</h3>
        </Link>
        {m.pending > 0 && (
          <p className="sticky-note">
            {m.pending} {plural(m.pending, "czeka", "czekają", "czeka")} na Ciebie
          </p>
        )}
        <p className="mt-0.5 text-sm text-muted">
          {showKind ? `${KIND_LABELS[m.kind].one} · ` : ""}
          {m.stage}
        </p>
        <p className="text-sm text-muted">
          {m.where}
          {now > 0 && ` · ${ago(m.updatedAt, now)}`}
        </p>
      </div>
      {actions && <MoreMenu m={m} {...actions} />}
    </li>
  );
}

function MoreMenu({ m, onCopy, onDelete }: { m: Material } & Actions) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** Przy lewej krawędzi ekranu menu rozwija się w prawo, żeby nie wyjść poza stronę. */
  const [toRight, setToRight] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);
  useDismiss(box, open, close);

  /** Po usunięciu fokus idzie na sąsiednią rzecz, a gdy była ostatnia, na nagłówek strony. */
  function remove() {
    const item = box.current?.closest("li");
    const next = (item?.nextElementSibling ?? item?.previousElementSibling)?.querySelector<HTMLElement>(".desk-link");
    const heading = item?.closest(".desk-page")?.querySelector<HTMLElement>("h1");
    onDelete(m);
    setTimeout(() => focusOn(next ?? heading));
  }

  return (
    <div ref={box} className="desk-more" data-open={open || undefined}>
      <button
        ref={button}
        type="button"
        className="desk-more-button"
        aria-label={`Więcej: ${m.title}`}
        aria-expanded={open}
        onClick={(e) => {
          setToRight(e.currentTarget.getBoundingClientRect().right < 280);
          setOpen((o) => !o);
          setDeleting(false);
        }}
      >
        <IconMore className="h-5 w-5" />
      </button>
      {open && !deleting && (
        <div className={`menu absolute top-12 w-52 ${toRight ? "left-0" : "right-0"}`}>
          <button
            type="button"
            className="menu-row min-h-11"
            autoFocus
            onClick={() => {
              onCopy(m);
              close(true);
            }}
          >
            Zrób kopię
          </button>
          <button type="button" className="menu-row min-h-11" onClick={() => setDeleting(true)}>
            Usuń…
          </button>
        </div>
      )}
      {open && deleting && (
        <div className={`menu absolute top-12 w-64 space-y-3 !p-3 ${toRight ? "left-0" : "right-0"}`}>
          <p>Usunąć „{m.title}” na zawsze? Zniknie z tej przeglądarki.</p>
          <div className="flex gap-2">
            <button type="button" className="btn btn-danger" onClick={remove}>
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
