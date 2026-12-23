import Link from "next/link";
import type { Video } from "@/lib/types";

/** Skąd wziął się filmik złożony ze slajdów i gdzie najłatwiej zmienić jego treść. */
export function FromPresentation({ from }: { from: NonNullable<Video["fromPresentation"]> }) {
  return (
    <p className="text-muted" data-testid="from-presentation">
      Ten filmik powstał ze slajdów prezentacji{" "}
      <Link href={`/prezentacje/${from.id}`} className="text-accent underline">
        {from.title}
      </Link>
      . Treść najłatwiej zmienić na slajdzie i zrobić filmik jeszcze raz.
    </p>
  );
}
