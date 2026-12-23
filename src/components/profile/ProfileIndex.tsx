"use client";

import { useEffect, useState } from "react";

const PARTS = [
  ["ty", "Kim jesteś"],
  ["wyglad", "Wygląd materiałów"],
  ["ocenianie", "Ocenianie"],
  ["ai", "AI"],
  ["kopia", "Kopia"],
  ["filmiki", "Filmiki"],
] as const;

/** Która część jest teraz pod okiem: ostatnia, której początek minął górę ekranu. */
function partOnScreen(): string {
  const tops = PARTS.map(([id]) => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity }));
  // Na samym dole strony krótkie części nie dojadą do góry: wtedy rozstrzyga kliknięta kotwica albo ostatnia część.
  if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    const hash = window.location.hash.slice(1);
    const clicked = tops.find((t) => t.id === hash && t.top >= 0);
    return clicked?.id ?? PARTS[PARTS.length - 1][0];
  }
  return tops.filter((t) => t.top <= 160).at(-1)?.id ?? PARTS[0][0];
}

/** Spis części profilu z zaznaczeniem, gdzie jesteś. Na telefonie poziomy pasek przyklejony u góry. */
export function ProfileIndex() {
  const [current, setCurrent] = useState<string>(PARTS[0][0]);

  useEffect(() => {
    const update = () => setCurrent(partOnScreen());
    update();
    const events = ["scroll", "resize", "hashchange"] as const;
    events.forEach((e) => window.addEventListener(e, update, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, update));
  }, []);

  // Na telefonie pasek jest węższy niż spis, więc zaznaczona pozycja musi sama wjechać w widok.
  useEffect(() => {
    const link = document.querySelector<HTMLElement>(`.profile-index a[href="#${current}"]`);
    const bar = link?.closest("ul");
    if (link && bar) bar.scrollTo({ left: link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2 });
  }, [current]);

  return (
    <nav className="profile-index" aria-label="Części profilu">
      <ul>
        {PARTS.map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={current === id ? "location" : undefined} onClick={() => setCurrent(id)}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
