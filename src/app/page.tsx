"use client";

import Link from "next/link";
import { BackupReminder } from "@/components/BackupReminder";
import { MaterialGrid } from "@/components/materials/MaterialGrid";
import { useMaterials } from "@/components/materials/useMaterials";
import { NewMaterial } from "@/components/start/NewMaterial";
import { useWelcomed, Welcome } from "@/components/Welcome";
import { KIND_LABELS, type MaterialKind } from "@/lib/materials";
import { useProfile } from "@/lib/profile";
import { useHydrated } from "@/lib/store";

/** Ile rzeczy leży na biurku; reszta czeka na listach. */
const ON_DESK = 6;

const ALL_LABEL: Record<MaterialKind, string> = {
  exam: "Wszystkie klasówki",
  presentation: "Wszystkie prezentacje",
  video: "Wszystkie filmiki",
};

/** Biurko: zdanie, od którego zaczyna się nowy materiał, a pod nim to, co już leży. */
export default function Home() {
  const [profile] = useProfile();
  const [welcomed] = useWelcomed();
  const hydrated = useHydrated();
  const all = useMaterials();
  const welcoming = hydrated && !profile.subject && !welcomed;
  // Najpierw to, co czeka na decyzję; w obu grupach od ostatnio zmienianego.
  const onDesk = [...all.filter((m) => m.pending > 0), ...all.filter((m) => m.pending === 0)].slice(0, ON_DESK);
  const more = (Object.keys(KIND_LABELS) as MaterialKind[]).filter((kind) =>
    all.some((m) => m.kind === kind && !onDesk.some((d) => d.kind === kind && d.id === m.id)),
  );

  return (
    <div className="desk-page space-y-10 [@media(max-height:800px)]:space-y-6">
      <h1 className="sr-only">Biurko</h1>
      {/* Przed odczytem danych z przeglądarki miejsce jest puste, żeby powitanie i zdanie nie mignęły na zmianę. */}
      <div className="min-h-72">
        {welcoming && <Welcome />}
        {hydrated && !welcoming && (
          <>
            <p className="mb-2 text-lg font-semibold text-muted">
              {profile.name ? `Dzień dobry, ${profile.name}` : "Witaj w PoGodzinach"}
            </p>
            <NewMaterial />
          </>
        )}
      </div>

      {all.length > 0 && (
        <section aria-labelledby="desk-heading">
          <h2 id="desk-heading" className="mb-5 text-2xl [@media(max-height:800px)]:mb-4">
            Na biurku
          </h2>
          <MaterialGrid items={onDesk} />
          {more.length > 0 && (
            <p className="mt-6 flex flex-wrap gap-3">
              {more.map((kind) => (
                <Link key={kind} href={KIND_LABELS[kind].href} className="btn-desk">
                  {ALL_LABEL[kind]} <span aria-hidden>→</span>
                </Link>
              ))}
            </p>
          )}
        </section>
      )}
      {hydrated && !welcoming && all.length === 0 && (
        <p className="text-muted">Biurko jest jeszcze puste. Wpisz temat pierwszej lekcji, a kartka położy się tutaj.</p>
      )}

      {hydrated && <BackupReminder materials={all.length} />}
    </div>
  );
}
