"use client";

import { plural } from "@/lib/pl";
import { countChecks, type Check } from "@/lib/animation/truth";

/**
 * Wynik kontroli (w kodzie: strażnik prawdy i strażnik klucza): najpierw problemy, potem to, co nauczyciel
 * musi sprawdzić sam, a na końcu (zwinięte) to, co logika sprawdziła i się zgadza.
 * Nazwa dla nauczyciela mówi tylko tyle, ile kontrola umie: liczy i porównuje, ale nie zna prawdy o świecie.
 */
export function TruthBox({ checks }: { checks: Check[] }) {
  if (!checks.length) return null;
  const n = countChecks(checks);
  const problems = checks.filter((c) => c.status === "problem");
  const todo = checks.filter((c) => c.status === "unverified");
  const done = checks.filter((c) => c.status === "ok");
  const agreed = `zgadza się: ${n.ok}`;
  const list = (
    <>
      <ul className="truth-list">
        {done.map((c, i) => (
          <li key={i}>✓ {c.message}</li>
        ))}
      </ul>
      <p className="truth-note">
        Aplikacja liczy rachunki i porównuje z tekstem lekcji. Faktów spoza tekstu nie zna: te sprawdzasz Ty.
      </p>
    </>
  );

  // Wszystko się zgadza: jeden cichy wiersz, szczegóły po rozwinięciu.
  if (!problems.length && !todo.length) {
    return (
      <details className="truth" data-testid="truth-box">
        <summary>
          <span className="text-ok" aria-hidden>
            ✓{" "}
          </span>
          Kontrola aplikacji · {agreed}
        </summary>
        {list}
      </details>
    );
  }

  return (
    <div className={`truth truth-open ${problems.length ? "truth-bad" : ""}`} data-testid="truth-box">
      <p className="truth-title">
        Kontrola aplikacji
        {problems.length > 0 && (
          <span className="text-danger">
            {" "}
            · {n.problem} {plural(n.problem, "problem", "problemy", "problemów")}
          </span>
        )}
      </p>
      {problems.length > 0 && (
        <ul className="truth-list font-semibold text-danger">
          {problems.map((c, i) => (
            <li key={i}>✗ {c.message}</li>
          ))}
        </ul>
      )}
      {todo.length > 0 && (
        <>
          <p className="font-semibold text-warn">? do sprawdzenia przez Ciebie: {n.unverified}</p>
          <ul className="truth-list">
            {todo.map((c, i) => (
              <li key={i}>? {c.message}</li>
            ))}
          </ul>
        </>
      )}
      {done.length > 0 && (
        <details>
          <summary>✓ {agreed}</summary>
          {list}
        </details>
      )}
    </div>
  );
}
