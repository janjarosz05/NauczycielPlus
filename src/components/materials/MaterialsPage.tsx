"use client";

import { MaterialGrid, KIND_ICON } from "@/components/materials/MaterialGrid";
import { useMaterials } from "@/components/materials/useMaterials";
import { KIND_LABELS, type Material, type MaterialKind } from "@/lib/materials";
import { useHydrated } from "@/lib/store";

/** Lista jednego rodzaju materiałów: nagłówek, przycisk „+ Nowa…”, siatka miniatur albo pusty stan. */
export function MaterialsPage({
  kind,
  lead,
  createLabel,
  emptyText,
  onCreate,
  onDelete,
}: {
  kind: MaterialKind;
  lead: string;
  createLabel: string;
  emptyText: string;
  onCreate: () => void;
  onDelete: (m: Material) => void;
}) {
  const hydrated = useHydrated();
  const items = useMaterials(kind);
  const Icon = KIND_ICON[kind];

  return (
    <div className="sheet mx-auto max-w-[96rem] md:pl-16">
      <div className="stagger space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl">
            <p className="flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-muted uppercase">
              <Icon className="h-5 w-5 text-pen" />
              Twoje materiały
            </p>
            <h1 className="mt-1 text-[clamp(2rem,4vw,3rem)] leading-tight">{KIND_LABELS[kind].many}</h1>
            <p className="mt-1 text-lg text-muted">{lead}</p>
          </div>
          <button className="btn-primary h-11 px-5 text-[0.95rem]" onClick={onCreate}>
            {createLabel}
          </button>
        </div>

        {hydrated && items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line-strong bg-card p-8 text-center text-muted">{emptyText}</div>
        )}

        {items.length > 0 && <MaterialGrid items={items} onDelete={onDelete} showKind={false} />}
      </div>
    </div>
  );
}
