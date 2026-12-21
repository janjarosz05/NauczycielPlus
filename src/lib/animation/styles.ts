/**
 * Style filmiku: jak scena się rusza, na czym stoi i czym jest narysowana. Kolory daje motyw, osobno.
 *
 * Styl nie zmienia treści, czasu ani miejsca tekstu na końcu sceny. Dzięki temu kontrola miejsca (parser scen)
 * i tempo czytania liczą się raz i zgadzają w każdym stylu, a gotowy filmik można przełączać bez poprawek.
 */
export type FilmStyleId = "spokojny" | "zeszyt" | "kronika" | "kino" | "dynamiczny";

export interface FilmStyle {
  id: FilmStyleId;
  name: string;
  /** Jedno zdanie dla nauczyciela: czym się wyróżnia i do czego pasuje. */
  hint: string;
  /** Jak pojawia się tekst: unosi się, pisze się od lewej, wyłania się w miejscu, wjeżdża z boku. */
  enter: "rise" | "write" | "fade" | "slide";
  /** Tło pod treścią. */
  backdrop: "none" | "grid" | "frame" | "bars" | "edge";
  /** Znak przy tytule sceny. */
  heading: "bar" | "marker" | "diamond" | "rule" | "side";
  /** Ramki, strzałki i osie. */
  cards: "clean" | "sketch" | "double" | "thin" | "block";
  bullet: "dot" | "dash" | "ring" | "square";
  /** Przejście między scenami. */
  change: "fade" | "page" | "dip" | "wipe";
  /** Tytuły i daty krojem szeryfowym. */
  serif?: boolean;
  /** Powolne zbliżenie przez całą scenę. */
  zoom?: boolean;
}

export const FILM_STYLES: readonly FilmStyle[] = [
  {
    id: "spokojny", name: "Spokojny", hint: "Tekst łagodnie się wyłania, nic nie odciąga uwagi. Pasuje do wszystkiego.",
    enter: "rise", backdrop: "none", heading: "bar", cards: "clean", bullet: "dot", change: "fade",
  },
  {
    id: "zeszyt", name: "Zeszyt", hint: "Kartka w kratkę, tytuł zakreślony markerem, ramki jak rysowane ręką. Tekst pisze się na oczach klasy.",
    enter: "write", backdrop: "grid", heading: "marker", cards: "sketch", bullet: "dash", change: "page",
  },
  {
    id: "kronika", name: "Kronika", hint: "Ramka jak w starej książce i szeryfowe tytuły. Dobra do historii i źródeł.",
    enter: "fade", backdrop: "frame", heading: "diamond", cards: "double", bullet: "ring", change: "fade", serif: true,
  },
  {
    id: "kino", name: "Kino", hint: "Czarne pasy, powolne zbliżenie i ściemnienie między scenami. Dobre na wstęp do lekcji.",
    enter: "fade", backdrop: "bars", heading: "rule", cards: "thin", bullet: "dot", change: "dip", zoom: true,
  },
  {
    id: "dynamiczny", name: "Dynamiczny", hint: "Tekst wjeżdża z boku, a między scenami przelatuje kolorowa plansza. Dobry na powtórkę.",
    enter: "slide", backdrop: "edge", heading: "side", cards: "block", bullet: "square", change: "wipe",
  },
];

export const DEFAULT_STYLE = FILM_STYLES[0];

/** Styl o podanym id. Nieznany (np. z nowszej wersji aplikacji) albo brak: spokojny. */
export const filmStyle = (id: string | undefined): FilmStyle => FILM_STYLES.find((s) => s.id === id) ?? DEFAULT_STYLE;

type Pt = [number, number];

/**
 * Kreska jak ręką: łamana zagęszczona punktami, które lekko uciekają na boki. Bez losowania, więc każda klatka
 * i każdy zapis filmiku mają tę samą kreskę. `seed`: numer kreski, żeby dwie obok siebie nie drżały tak samo.
 */
export function sketch(pts: Pt[], seed: number, amp = 1.25): Pt[] {
  const out: Pt[] = [];
  let way = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / 22));
    const [nx, ny] = len ? [-(b[1] - a[1]) / len, (b[0] - a[0]) / len] : [0, 0];
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const d = way + (len * k) / n;
      const off = amp * (Math.sin(d * 0.031 + seed * 1.9) + 0.7 * Math.sin(d * 0.083 + seed * 4.3));
      out.push([a[0] + ((b[0] - a[0]) * k) / n + nx * off, a[1] + ((b[1] - a[1]) * k) / n + ny * off]);
    }
    way += len;
  }
  return out;
}
