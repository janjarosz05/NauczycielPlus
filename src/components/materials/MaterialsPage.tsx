"use client";

import { MaterialGrid } from "@/components/materials/MaterialGrid";
import { useMaterials } from "@/components/materials/useMaterials";
import { KIND_LABELS, type Material, type MaterialKind } from "@/lib/materials";
import { useHydrated } from "@/lib/store";

/** Lista jednego rodzaju materiałów na blacie w jego kolorze: nagłówek, przycisk „+ Nowa…”, materiały. */
export function MaterialsPage({
  kind,
  lead,
  createLabel,
  emptyText,
  onCreate,
  onCopy,
  onDelete,
}: {
  kind: MaterialKind;
  lead: string;
  createLabel: string;
  emptyText: string;
  onCreate: () => void;
  onCopy: (m: Material) => void;
  onDelete: (m: Material) => void;
}) {
  const hydrated = useHydrated();
  const items = useMaterials(kind);
  const empty = hydrated && items.length === 0;

  return (
    <div data-area={kind} className="desk-page">
      <h1 tabIndex={-1} className="outline-none text-[clamp(2.25rem,5vw,3.5rem)] leading-tight">{KIND_LABELS[kind].many}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button type="button" className="btn-go min-h-14 px-7 text-lg" onClick={onCreate}>
          {createLabel}
        </button>
        <p className="max-w-[46ch] text-muted">{empty ? emptyText : lead}</p>
      </div>
      {items.length > 0 && (
        <div className="mt-12">
          <h2 className="sr-only">Na biurku</h2>
          <MaterialGrid items={items} actions={{ onCopy, onDelete }} showKind={false} />
        </div>
      )}
    </div>
  );
}
