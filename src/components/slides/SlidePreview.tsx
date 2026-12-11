/**
 * Miniatura slajdu 16:9, wyglądająca jak slajd w pliku PPTX.
 * Rozmiary tekstu są liczone od szerokości miniatury (jednostki cqw), więc proporcje się zgadzają.
 */
export function SlidePreview({
  title,
  bullets = [],
  subtitle,
  cover = false,
  muted = false,
}: {
  title: string;
  bullets?: string[];
  subtitle?: string;
  cover?: boolean;
  muted?: boolean;
}) {
  if (cover) {
    return (
      <div className="@container w-full">
        <div className="flex aspect-video w-full flex-col justify-center rounded-md bg-[#2f5d50] px-[6%] text-white shadow-sm">
          <div className="text-[6cqw] leading-tight font-bold">{title}</div>
          {subtitle && <div className="mt-[2%] text-[3.4cqw] text-[#dcebe5]">{subtitle}</div>}
        </div>
      </div>
    );
  }
  return (
    <div className={`@container w-full ${muted ? "opacity-60" : ""}`}>
      <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border bg-white px-[5%] pt-[4%] text-[#1c1c1a] shadow-sm">
        <div className="absolute inset-x-0 top-0 h-[1.6%] bg-[#2f5d50]" />
        <div className="text-[4.6cqw] leading-tight font-bold">{title || "(bez tytułu)"}</div>
        <ul className="mt-[3%] list-disc space-y-[1.2%] pl-[4%] text-[3.3cqw] leading-snug">
          {bullets
            .filter((b) => b.trim())
            .map((b, i) => (
              <li key={i}>{b}</li>
            ))}
        </ul>
      </div>
    </div>
  );
}
