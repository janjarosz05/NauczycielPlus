"use client";

import Link from "next/link";
import { useMaterials } from "@/components/materials/useMaterials";
import type { MaterialKind } from "@/lib/materials";
import { useHydrated } from "@/lib/store";
import { IconExam, IconFilm, IconProfile, IconSlides, IconStart } from "./icons";

const isActive = (href: string, path?: string) =>
  path !== undefined && (path === href || (href !== "/" && path.startsWith(`${href}/`)));

/**
 * Przewodnik po aplikacji: z lewej na komputerze (szeroki albo same ikony), na telefonie pasek na dole.
 * Przy materiałach licznik w kolorze zakreślacza: ile propozycji AI czeka na decyzję.
 * Bez `active` (zanim znany jest adres strony) żaden link nie jest wyróżniony.
 */
export function Guide({ active }: { active?: string }) {
  const hydrated = useHydrated();
  const materials = useMaterials();
  const waiting = (kind: MaterialKind) => materials.filter((m) => m.kind === kind).reduce((n, m) => n + m.pending, 0);

  const link = (href: string, label: string, Icon: (p: { className?: string }) => React.ReactNode, count = 0) => (
    <li>
      <Link href={href} className="guide-link" aria-current={isActive(href, active) ? "page" : undefined}>
        <Icon className="h-6 w-6 shrink-0" />
        <span className="guide-label">{label}</span>
        {hydrated && count > 0 && (
          <span className="tally" title={`Czeka na Twoją decyzję: ${count}`}>
            {count}
            <span className="sr-only"> czeka na Twoją decyzję</span>
          </span>
        )}
      </Link>
    </li>
  );

  return (
    <nav className="guide" aria-label="Główne menu">
      <ul>
        {link("/", "Start", IconStart)}
        <li className="guide-heading" aria-hidden>
          Twoje materiały
        </li>
        {link("/klasowki", "Klasówki", IconExam, waiting("exam"))}
        {link("/prezentacje", "Prezentacje", IconSlides, waiting("presentation"))}
        {link("/filmiki", "Filmiki", IconFilm, waiting("video"))}
        <li className="guide-sep" aria-hidden />
        {link("/profil", "Mój profil", IconProfile)}
      </ul>
      <div className="guide-extra mx-2 mt-6 rounded-xl border border-dashed border-border p-3 text-sm text-muted">
        <p className="font-display text-base font-bold text-foreground">
          AI proponuje.
          <br />
          <span className="text-pen">Ty decydujesz.</span>
        </p>
        <p className="mt-1">Nic nie trafia do materiałów bez Twojej decyzji.</p>
      </div>
    </nav>
  );
}
