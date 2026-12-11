import Link from "next/link";

const LINKS = [
  { href: "/", label: "Start" },
  { href: "/profil", label: "Mój profil" },
  { href: "/klasowki", label: "Klasówki" },
  { href: "/prezentacje", label: "Prezentacje" },
  { href: "/filmiki", label: "Filmiki" },
];

const isActive = (href: string, path?: string) =>
  path !== undefined && (path === href || (href !== "/" && path.startsWith(`${href}/`)));

/** Same linki. Bez `active` (np. zanim znany jest adres) żaden nie jest wyróżniony. */
export function NavLinkList({ active }: { active?: string }) {
  return (
    <>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={isActive(l.href, active) ? "font-medium text-accent" : "text-muted hover:text-foreground"}
        >
          {l.label}
        </Link>
      ))}
    </>
  );
}
