"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMaterials } from "@/components/materials/useMaterials";
import type { MaterialKind } from "@/lib/materials";
import { useHydrated } from "@/lib/store";
import { useVideosShown } from "@/lib/videos/visible";
import { IconDesk, IconExam, IconFilm, IconProfile, IconSlides } from "./icons";

const isActive = (href: string, path?: string) =>
  path !== undefined && (path === href || (href !== "/" && path.startsWith(`${href}/`)));

/**
 * Menu aplikacji. Przy materiałach żółty licznik: ile propozycji AI czeka na decyzję.
 * Bez `active` (zanim znany jest adres strony) żaden link nie jest wyróżniony.
 */
export function Menu({ active }: { active?: string }) {
  const hydrated = useHydrated();
  const materials = useMaterials();
  const videosShown = useVideosShown();
  const waiting = (kind: MaterialKind) => materials.filter((m) => m.kind === kind).reduce((n, m) => n + m.pending, 0);

  const link = (href: string, label: string, Icon: (p: { className?: string }) => React.ReactNode, count = 0) => (
    <li>
      <Link href={href} className="top-link" aria-current={isActive(href, active) ? "page" : undefined}>
        <Icon className="h-6 w-6 md:hidden" />
        {label}
        {hydrated && count > 0 && (
          <span className="tally" data-tip={`Czeka na Twoją decyzję: ${count}`}>
            {count}
            <span className="sr-only"> czeka na Twoją decyzję</span>
          </span>
        )}
      </Link>
    </li>
  );

  return (
    <nav className="top-nav" aria-label="Główne menu">
      <ul className="flex gap-1">
        {link("/", "Biurko", IconDesk)}
        {link("/klasowki", "Klasówki", IconExam, waiting("exam"))}
        {link("/prezentacje", "Prezentacje", IconSlides, waiting("presentation"))}
        {(videosShown || isActive("/filmiki", active)) && link("/filmiki", "Filmiki", IconFilm, waiting("video"))}
        {link("/profil", "Profil", IconProfile)}
      </ul>
    </nav>
  );
}

export function ActiveMenu() {
  return <Menu active={usePathname()} />;
}
