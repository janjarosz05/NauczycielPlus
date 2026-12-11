"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Start" },
  { href: "/profil", label: "Mój profil" },
  { href: "/klasowki", label: "Klasówki" },
  { href: "/prezentacje", label: "Prezentacje" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b border-border bg-card">
      <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-4 px-4 py-3 text-sm">
        <span className="font-semibold">Nauczyciel Plus</span>
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={path === l.href ? "font-medium text-accent" : "text-muted hover:text-foreground"}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
