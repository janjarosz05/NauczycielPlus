"use client";

import { useState } from "react";

/**
 * Znak aplikacji: lampka na biurku, która zamiast żarówki ma zegar. Wskazówki stoją na 16:00, czyli „po godzinach”,
 * a światło pada na nazwę. Stąd bierze się żółty w całej aplikacji.
 *
 * Lampka zapala się raz po wejściu na stronę. Pasek znika przy otwartym materiale i wraca, a każde pojawienie się
 * uruchamiałoby animację CSS od nowa, dlatego po pierwszym razie klasa `logo-wakes` schodzi.
 * Style: app/styles/logo.css. Ta sama głowa lampki jest w ikonie karty (app/icon.svg).
 */
export function Logo() {
  const [awake, setAwake] = useState(false);
  return (
    <span className={awake ? "logo" : "logo logo-wakes"} aria-hidden>
      <svg viewBox="0 0 52 50" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4.5 46.5h17" strokeWidth="4" />
        <path d="M13 45v-7L6 24" strokeWidth="3.6" />
        <g className="logo-head">
          <path d="M6 24 24 6" strokeWidth="3.6" />
          <g transform="translate(32 18) rotate(-24)" fill="currentColor" strokeWidth="2.4">
            <path d="M-13 0C-13-9-7.5-13.2 0-13.2S13-9 13 0Z" />
            <path d="M-3-14.5h6" strokeWidth="5" />
          </g>
          {/* Obwódka w kolorze blatu oddziela tarczę od klosza. */}
          <circle cx="33.8" cy="22.1" r="11.5" className="logo-face" />
          <g className="logo-hands">
            <path d="M33.8 22.1v-6.3" className="logo-minute" />
            <path d="m33.8 22.1 4.7 2.7" className="logo-hour" />
          </g>
        </g>
      </svg>
      <span className="logo-name font-display" onAnimationEnd={() => setAwake(true)}>
        PoGodzinach
      </span>
    </span>
  );
}
