import type { Material } from "@/lib/materials";
import { CSS_FONT } from "@/lib/themes";

/**
 * Materiał jako rzecz leżąca na blacie, rysowana z jego danych: klasówka to kartka A4, prezentacja i filmik
 * to klatka 16:9 w swoim motywie. To ozdoba (aria-hidden): tytuł i stan czyta się z opisu pod spodem.
 */
export function MaterialShape({ m }: { m: Material }) {
  return (
    <div className="shape" data-kind={m.kind} aria-hidden>
      {m.kind === "exam" && <Sheet m={m} />}
      {m.kind === "presentation" && <Slide m={m} />}
      {m.kind === "video" && <Frame m={m} />}
    </div>
  );
}

/**
 * Tytuł narysowany na materiale. Tekst idzie przez CSS (content: attr), nie do drzewa strony,
 * żeby czytnik i wyszukiwanie znały go tylko raz, z opisu.
 */
function Title({ text, className }: { text: string; className: string }) {
  return <div data-title={text} className={`${className} before:content-[attr(data-title)]`} />;
}

/** Kartka zawsze biała, jak z drukarki. Kresek tyle, ile zadań jest na kartce (najwyżej pięć). */
function Sheet({ m }: { m: Material }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#fff] px-[11%] pt-[11%] text-[#17192e]">
      <Title text={m.title} className="line-clamp-2 font-[Georgia,serif] text-[0.875rem] leading-tight font-bold" />
      <div className="mt-[10%] space-y-[9%]">
        {Array.from({ length: Math.min(m.lines, 5) }, (_, i) => (
          <div key={i} className="space-y-[5px]">
            <div className="h-[5px] rounded-full bg-[#d5d7e0]" />
            <div className="h-[5px] rounded-full bg-[#d5d7e0]" style={{ width: `${[78, 55, 68][i % 3]}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Slide({ m }: { m: Material }) {
  const t = m.theme;
  if (!t) return null;
  const c = t.colors;
  return (
    <div
      className="absolute inset-0 flex flex-col justify-center overflow-hidden px-[9%]"
      style={{ background: c.cover, color: c.onCover, fontFamily: CSS_FONT[t.font] }}
    >
      <Title text={m.title} className="line-clamp-3 text-[1.05rem] leading-tight font-bold" />
      <div className="mt-[5%] h-[5px] w-[22%] rounded-full" style={{ background: c.highlight }} />
    </div>
  );
}

/** Klatka filmiku: oś z wykresem, przycisk odtwarzania i długość. */
function Frame({ m }: { m: Material }) {
  const t = m.theme;
  if (!t) return null;
  const c = t.colors;
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: c.bg, color: c.ink, fontFamily: CSS_FONT[t.font] }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 160 90" preserveAspectRatio="none">
        <path d="M12 12v66h136" stroke={c.grid} strokeWidth="1.4" fill="none" />
        <path d="M12 70 L60 56 L96 62 L148 30" stroke={c.accent} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      </svg>
      <Title text={m.title} className="relative line-clamp-2 px-[7%] pt-[6%] text-[0.95rem] leading-tight font-bold" />
      <span
        className="absolute top-1/2 left-1/2 flex aspect-square h-[30%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full"
        style={{ background: c.accent, color: c.onAccent }}
      >
        <svg viewBox="0 0 24 24" className="ml-[8%] h-[45%] w-[45%]" fill="currentColor">
          <path d="M7 4.5v15l12-7.5z" />
        </svg>
      </span>
      <span className="absolute bottom-2 left-2 rounded-md px-1.5 text-[0.8125rem] font-bold tabular-nums" style={{ background: c.caption, color: c.captionInk }}>
        {m.badge}
      </span>
    </div>
  );
}
