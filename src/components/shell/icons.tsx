/** Ikony aplikacji: cienka kreska, rysowane jak długopisem. Zawsze obok tekstu albo z aria-label na przycisku. */
type P = { className?: string };

const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Szkoła z flagą. */
export const IconStart = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M3.5 20.5h17M5 20.5V10.8L12 6l7 4.8v9.7" />
    <path d="M10 20.5v-5h4v5M12 6V2.8l3 1.1-3 1.1" />
  </svg>
);

/** Kartka klasówki z ocenionym zadaniem. */
export const IconExam = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M6.5 3.5h8l3.5 3.5v13.5h-11.5z" />
    <path d="M9.5 10h5M9.5 13.5h5M9.5 17h3" />
    <path d="m5 10.5 1 1 2-2.2" />
  </svg>
);

/** Tablica na sztaludze. */
export const IconSlides = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="3" y="4" width="18" height="11.5" rx="1.5" />
    <path d="M7.5 15.5 6 20.5M16.5 15.5l1.5 5M12 15.5v3M7 8.5h6M7 11.5h9" />
  </svg>
);

/** Klatka filmu z przyciskiem odtwarzania. */
export const IconFilm = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m10.2 9.2 4.6 2.8-4.6 2.8z" />
  </svg>
);

/** Nauczyciel(ka). */
export const IconProfile = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="8.5" r="3.6" />
    <path d="M4.8 20.2c1-3.7 3.8-5.7 7.2-5.7s6.2 2 7.2 5.7" />
  </svg>
);

export const IconMenu = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
);

export const IconPlus = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconSun = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </svg>
);

export const IconMoon = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z" />
  </svg>
);

export const IconDevice = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
    <path d="M8.5 20h7M12 16.5V20" />
  </svg>
);

export const IconMore = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="5.5" r="0.9" fill="currentColor" />
    <circle cx="12" cy="12" r="0.9" fill="currentColor" />
    <circle cx="12" cy="18.5" r="0.9" fill="currentColor" />
  </svg>
);

export const IconCheck = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="m4.5 12.5 4.5 4.5 10.5-11" />
  </svg>
);
