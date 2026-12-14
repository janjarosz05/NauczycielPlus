import type { CSSProperties } from "react";
import type { Material } from "@/lib/materials";
import { plural } from "@/lib/pl";
import { CSS_FONT } from "@/lib/themes";

/**
 * Miniatura materiału, rysowana z jego danych (bez obrazków): kartka klasówki, okładka prezentacji
 * w jej motywie, klatka filmiku. Na dole czerwony pasek: ile decyzji już za nauczycielem.
 * Cała miniatura jest ozdobą (aria-hidden); tytuł i stan czyta się z opisu pod nią.
 */
export function MaterialThumb({ m }: { m: Material }) {
  return (
    <div className="thumb" aria-hidden>
      {m.kind === "exam" && <ExamSheet m={m} />}
      {m.kind === "presentation" && <Cover m={m} />}
      {m.kind === "video" && <Frame m={m} />}
      {m.pending > 0 && (
        <span className="thumb-wait">
          {m.pending} {plural(m.pending, "czeka", "czekają", "czeka")}
        </span>
      )}
      <span className="thumb-badge">{m.badge}</span>
      {m.progress > 0 && (
        <span className="thumb-progress">
          <span style={{ width: `${Math.round(m.progress * 100)}%` }} />
        </span>
      )}
    </div>
  );
}

/**
 * Tytuł narysowany na miniaturze. Tekst idzie przez CSS (content: attr), nie do drzewa strony,
 * bo to obrazek: tytuł do czytania i wyszukiwania jest pod miniaturą.
 */
function Title({ text, className, style }: { text: string; className: string; style?: CSSProperties }) {
  return <div data-title={text} className={`${className} before:content-[attr(data-title)]`} style={style} />;
}

const GRID: CSSProperties = {
  backgroundColor: "#efe9dc",
  backgroundImage:
    "linear-gradient(rgb(52 92 150 / .16) 1px, transparent 1px), linear-gradient(90deg, rgb(52 92 150 / .16) 1px, transparent 1px)",
  backgroundSize: "9px 9px",
};

/** Wydrukowana kartka: tytuł, linijki zadań, kratki na punkty. Kartka zawsze biała, jak z drukarki. */
function ExamSheet({ m }: { m: Material }) {
  const lines = Math.max(2, Math.min(m.lines, 5));
  return (
    <div className="absolute inset-0" style={GRID}>
      <div
        className="absolute top-[12%] left-[14%] h-[100%] w-[58%] rounded-sm px-[6%] pt-[5%]"
        style={{ background: "#fffdf6", color: "#17192e", transform: "rotate(-2.5deg)", boxShadow: "0 8px 18px -8px rgb(23 25 46 / .45)" }}
      >
        <Title text={m.title} className="truncate font-display text-[0.8rem] leading-tight font-bold" />
        <div className="mt-[3%] h-[3px] w-[45%] rounded" style={{ background: "#c43e24" }} />
        <div className="mt-[6%] space-y-[6%]">
          {Array.from({ length: lines }, (_, i) => (
            <div key={i} className="flex items-center gap-[5%]" style={{ opacity: i < m.lines ? 1 : 0.35 }}>
              <span className="text-[0.55rem] font-bold">{i + 1}.</span>
              <span className="h-[3px] flex-1 rounded" style={{ background: "#9aa0b4" }} />
              <span className="h-[9px] w-[9px] rounded-[2px] border" style={{ borderColor: "#9aa0b4" }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Okładka prezentacji w jej motywie, z kolejnym slajdem wystającym spod spodu. */
function Cover({ m }: { m: Material }) {
  const t = m.theme;
  if (!t) return null;
  const c = t.colors;
  return (
    <div className="absolute inset-0" style={{ background: c.paper }}>
      <div className="absolute right-[6%] bottom-[10%] h-[52%] w-[46%] rounded-md p-[3%]" style={{ background: c.paper, boxShadow: `0 0 0 1px ${c.grid}` }}>
        <div className="h-[10%] w-[60%] rounded" style={{ background: c.accent }} />
        <div className="mt-[10%] space-y-[8%]">
          <div className="h-[6px] w-[80%] rounded" style={{ background: c.muted, opacity: 0.6 }} />
          <div className="h-[6px] w-[65%] rounded" style={{ background: c.muted, opacity: 0.6 }} />
        </div>
      </div>
      <div
        className="absolute top-[9%] left-[6%] flex h-[62%] w-[66%] flex-col justify-end rounded-md p-[5%]"
        style={{ background: c.cover, color: c.onCover, fontFamily: CSS_FONT[t.font], boxShadow: "0 10px 22px -10px rgb(0 0 0 / .45)" }}
      >
        <Title text={m.title} className="line-clamp-2 text-[0.95rem] leading-tight font-bold" />
        <div className="mt-[5%] h-[4px] w-[22%] rounded" style={{ background: c.highlight }} />
      </div>
    </div>
  );
}

/** Klatka filmiku: wykres na siatce w kolorach motywu i przycisk odtwarzania. */
function Frame({ m }: { m: Material }) {
  const t = m.theme;
  if (!t) return null;
  const c = t.colors;
  return (
    <div className="absolute inset-0" style={{ background: c.bg, color: c.ink }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 90" preserveAspectRatio="none">
        {[18, 36, 54, 72].map((y) => (
          <line key={y} x1="0" x2="160" y1={y} y2={y} stroke={c.grid} strokeWidth="0.6" />
        ))}
        {[32, 64, 96, 128].map((x) => (
          <line key={x} y1="0" y2="90" x1={x} x2={x} stroke={c.grid} strokeWidth="0.6" />
        ))}
        <path d="M8 78 L152 14" stroke={c.accent} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <circle cx="64" cy="53" r="3.2" fill={c.highlight} />
      </svg>
      <Title
        text={m.title}
        className="absolute bottom-[8%] left-[4%] max-w-[64%] truncate rounded px-[2.5%] py-[1%] text-[0.78rem] font-bold"
        style={{ background: c.caption, color: c.captionInk }}
      />
      <div
        className="absolute top-1/2 left-1/2 flex h-[30%] aspect-square -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
        style={{ background: c.accent, color: c.onAccent, boxShadow: "0 6px 16px -6px rgb(0 0 0 / .5)" }}
      >
        <svg viewBox="0 0 24 24" className="ml-[8%] h-[45%] w-[45%]" fill="currentColor">
          <path d="M7 4.5v15l12-7.5z" />
        </svg>
      </div>
    </div>
  );
}
