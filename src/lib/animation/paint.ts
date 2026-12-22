/**
 * Malarz: rysuje listę kształtów z silnika (render.ts) na płótnie przeglądarki.
 * To jedyne miejsce silnika, które dotyka canvasu.
 */
import { clamp01, H, W, type Measure, type Op, type Weight } from "./render";

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/**
 * Jeden krój pisma we wszystkich motywach. Kontrola miejsca na tekst (parser scen) sprawdza scenę
 * dla szerokości właśnie takich krojów, więc scena, która ją przeszła, mieści się w każdym motywie.
 * Motyw zmienia w filmiku tylko kolory. Styl „Kronika” ma szeryfowe tytuły: ich szerokość jest podobna,
 * a rozmiar i tak dobiera się do prawdziwej miary.
 */
export const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const SERIF_STACK = 'Georgia, "Times New Roman", "Liberation Serif", serif';

export const cssFont = (size: number, weight: Weight = 400, italic = false, serif = false) =>
  `${italic ? "italic " : ""}${weight} ${size}px ${serif ? SERIF_STACK : FONT_STACK}`;

const measures = new WeakMap<Ctx2D, Measure>();

/** Pomiar tekstu tym samym płótnem, które potem rysuje (z pamięcią podręczną). */
export function measureWith(ctx: Ctx2D): Measure {
  let m = measures.get(ctx);
  if (!m) {
    const cache = new Map<string, number>();
    m = (text, size, weight = 400, serif = false) => {
      const key = `${weight}|${size}|${serif ? "s" : ""}|${text}`;
      let w = cache.get(key);
      if (w === undefined) {
        ctx.font = cssFont(size, weight, false, serif);
        w = ctx.measureText(text).width;
        if (cache.size > 5000) cache.clear();
        cache.set(key, w);
      }
      return w;
    };
    measures.set(ctx, m);
  }
  return m;
}

function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (r > 0 && "roundRect" in ctx) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else ctx.rect(x, y, w, h);
}

function arrowHead(ctx: Ctx2D, from: [number, number], to: [number, number], size: number) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  ctx.beginPath();
  ctx.moveTo(to[0] + Math.cos(angle) * size * 0.4, to[1] + Math.sin(angle) * size * 0.4);
  ctx.lineTo(to[0] - Math.cos(angle - 0.5) * size, to[1] - Math.sin(angle - 0.5) * size);
  ctx.lineTo(to[0] - Math.cos(angle + 0.5) * size, to[1] - Math.sin(angle + 0.5) * size);
  ctx.closePath();
  ctx.fill();
}

/** Rysuje klatkę. `scale` pozwala rysować na mniejszym płótnie (podgląd) tę samą scenę 1280×720. */
export function paint(ctx: Ctx2D, ops: Op[], scale = 1) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, W, H);
  draw(ctx, ops, 1);
}

/** Tekst odsłonięty od lewej do ułamka `reveal` swojej szerokości, jakby się pisał. */
function clipReveal(ctx: Ctx2D, o: Extract<Op, { op: "text" }>, reveal: number) {
  const w = ctx.measureText(o.text).width;
  const left = o.align === "center" ? o.x - w / 2 : o.align === "right" ? o.x - w : o.x;
  ctx.beginPath();
  ctx.rect(left - 4, o.y - o.size, (w + 8) * reveal, o.size * 3);
  ctx.clip();
}

/** `dim`: przygaszenie całej grupy, w której są te kształty. */
function draw(ctx: Ctx2D, ops: Op[], dim: number) {
  for (const o of ops) {
    const alpha = clamp01(o.alpha ?? 1) * dim;
    if (alpha <= 0) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    switch (o.op) {
      case "group": {
        const k = o.scale ?? 1;
        ctx.translate((o.dx ?? 0) + (W / 2) * (1 - k), (o.dy ?? 0) + (H / 2) * (1 - k));
        ctx.scale(k, k);
        draw(ctx, o.ops, alpha);
        break;
      }
      case "rect":
        if (o.w <= 0 || o.h <= 0) break;
        roundRect(ctx, o.x, o.y, o.w, o.h, o.r ?? 0);
        if (o.fill) {
          ctx.fillStyle = o.fill;
          ctx.fill();
        }
        if (o.stroke) {
          ctx.strokeStyle = o.stroke;
          ctx.lineWidth = o.lw ?? 1;
          ctx.stroke();
        }
        break;
      case "text":
        ctx.font = cssFont(o.size, o.weight, o.italic, o.serif);
        ctx.fillStyle = o.color;
        ctx.textAlign = o.align ?? "left";
        ctx.textBaseline = o.baseline ?? "top";
        if (o.reveal !== undefined) clipReveal(ctx, o, o.reveal);
        if (o.halo) {
          ctx.strokeStyle = o.halo;
          ctx.lineWidth = Math.max(3, o.size * 0.3);
          ctx.lineJoin = "round";
          ctx.strokeText(o.text, o.x, o.y);
        }
        ctx.fillText(o.text, o.x, o.y);
        break;
      case "line": {
        if (o.pts.length < 2) break;
        if (o.clip) {
          ctx.beginPath();
          ctx.rect(o.clip.x, o.clip.y, o.clip.w, o.clip.h);
          ctx.clip();
        }
        ctx.strokeStyle = o.color;
        ctx.fillStyle = o.color;
        ctx.lineWidth = o.lw;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (o.dash) ctx.setLineDash(o.dash);
        ctx.beginPath();
        ctx.moveTo(o.pts[0][0], o.pts[0][1]);
        for (const [x, y] of o.pts.slice(1)) ctx.lineTo(x, y);
        ctx.stroke();
        if (o.head) {
          ctx.setLineDash([]);
          arrowHead(ctx, o.pts[o.pts.length - 2], o.pts[o.pts.length - 1], 8 + o.lw * 2.5);
        }
        break;
      }
      case "circle":
        if (o.r <= 0) break;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        if (o.fill) {
          ctx.fillStyle = o.fill;
          ctx.fill();
        }
        if (o.stroke) {
          ctx.strokeStyle = o.stroke;
          ctx.lineWidth = o.lw ?? 1;
          ctx.stroke();
        }
        break;
      case "arc":
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, o.from, o.to);
        ctx.strokeStyle = o.color;
        ctx.lineWidth = o.lw;
        ctx.lineCap = "round";
        ctx.stroke();
        break;
    }
    ctx.restore();
  }
}
