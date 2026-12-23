import type { OutlineItem } from "@/lib/types";

/** Zatwierdzony konspekt: sam tekst, więc zaglądanie tu niczego nie zmienia. */
export function OutlineReading({ outline }: { outline: OutlineItem[] }) {
  return (
    <ol>
      {outline.map((o, i) => (
        <li key={o.id} className="outline-row" data-testid="outline-read">
          <span className="outline-no" aria-hidden>
            {i + 2}.
          </span>
          <div className="col-span-2 min-w-0 px-1.5">
            <p className="text-[1.1rem] leading-8 font-bold">{o.title}</p>
            {o.goal && <p>{o.goal}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
