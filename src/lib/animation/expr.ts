/**
 * Bezpieczny kalkulator wzorów funkcji, np. „2x + 1”, „x² − 4”, „sin(x)”, „|x − 2|”, „sin(30°)”.
 *
 * Wzór NIE jest wykonywany jako kod JavaScript (żadnego eval). Parser buduje z niego
 * drzewo małych funkcji, które umieją wyłącznie liczyć. Dzięki temu ani AI, ani nikt inny
 * nie przemyci w „funkcji” niczego poza matematyką.
 */

export type Fn = (x: number) => number;

export type ExprResult = { ok: true; fn: Fn } | { ok: false; error: string };

type Op = "+" | "-" | "*" | "/" | "^" | "(" | ")" | "|" | "√" | "°";
type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: Op };

const FUNCS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tg: Math.tan,
  tan: Math.tan,
  ctg: (v) => 1 / Math.tan(v),
  cot: (v) => 1 / Math.tan(v),
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

/** Znane nazwy, od najdłuższej: „xsin” dzielimy na „x” i „sin”, „exp” zostaje funkcją. */
const NAMES = [...Object.keys(FUNCS), ...Object.keys(CONSTS), "x"].sort((a, b) => b.length - a.length);

const MAX_LENGTH = 120;

class ExprError extends Error {}

/** Ujednolica zapis: „y = …”, minus z klawiatury Worda, kropka mnożenia, potęgi z indeksem górnym. */
function prepare(input: string): string {
  return input
    .toLowerCase()
    .replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=\s*/, "")
    .replace(/[−–—]/g, "-")
    .replace(/[·×⋅∙]/g, "*")
    .replace(/[÷:]/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/π/g, "pi")
    .replace(/º/g, "°");
}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    if (/^\s/.test(rest)) {
      i += 1;
      continue;
    }
    const num = /^\d+(?:[.,]\d+)?/.exec(rest);
    if (num) {
      out.push({ t: "num", v: Number(num[0].replace(",", ".")) });
      i += num[0].length;
      continue;
    }
    const word = /^[a-ząćęłńóśźż]+/.exec(rest);
    if (word) {
      let w = word[0];
      while (w) {
        const name = NAMES.find((n) => w.startsWith(n));
        if (!name) {
          throw new ExprError(
            `Nie znam nazwy „${w}”. We wzorze mogą być: x, liczby, pi, e, stopnie (30°) i funkcje sin, cos, tg, ctg, sqrt, abs, ln, log, exp.`,
          );
        }
        out.push({ t: "id", v: name });
        w = w.slice(name.length);
      }
      i += word[0].length;
      continue;
    }
    if ("+-*/^()|√°".includes(rest[0])) {
      out.push({ t: "op", v: rest[0] as Op });
      i += 1;
      continue;
    }
    throw new ExprError(`Nie znam znaku „${rest[0]}”.`);
  }
  return out;
}

class Parser {
  private i = 0;
  private absDepth = 0;

  constructor(private readonly toks: Tok[]) {}

  parse(): Fn {
    if (!this.toks.length) throw new ExprError("Wzór funkcji jest pusty.");
    const fn = this.expr();
    const left = this.toks[this.i];
    if (left) throw new ExprError(`Niepotrzebny znak „${left.t === "op" ? left.v : String(left.v)}”.`);
    return fn;
  }

  private peek() {
    return this.toks[this.i];
  }

  private isOp(v: Op) {
    const t = this.peek();
    return t?.t === "op" && t.v === v;
  }

  private next() {
    return this.toks[this.i++];
  }

  private expr(): Fn {
    let left = this.term();
    while (this.isOp("+") || this.isOp("-")) {
      const minus = this.isOp("-");
      this.next();
      const right = this.term();
      const l = left;
      left = minus ? (x) => l(x) - right(x) : (x) => l(x) + right(x);
    }
    return left;
  }

  private term(): Fn {
    let left = this.unary();
    for (;;) {
      if (this.isOp("*") || this.isOp("/")) {
        const div = this.isOp("/");
        this.next();
        const right = this.unary();
        const l = left;
        left = div ? (x) => l(x) / right(x) : (x) => l(x) * right(x);
      } else if (this.startsFactor()) {
        // Mnożenie bez znaku: 2x, 3(x + 1), x sin(x)
        const right = this.power();
        const l = left;
        left = (x) => l(x) * right(x);
      } else {
        return left;
      }
    }
  }

  private startsFactor() {
    const t = this.peek();
    if (!t) return false;
    if (t.t !== "op") return true;
    return t.v === "(" || t.v === "√" || (t.v === "|" && this.absDepth === 0);
  }

  private unary(): Fn {
    if (this.isOp("-")) {
      this.next();
      const f = this.unary();
      return (x) => -f(x);
    }
    if (this.isOp("+")) {
      this.next();
      return this.unary();
    }
    return this.power();
  }

  private power(): Fn {
    const base = this.degrees(this.primary());
    if (!this.isOp("^")) return base;
    this.next();
    const exp = this.unary();
    return (x) => Math.pow(base(x), exp(x));
  }

  /** Stopnie jak w szkole: „30°” albo „x°” to kąt w stopniach, a sin, cos i tg liczą w radianach. */
  private degrees(f: Fn): Fn {
    if (!this.isOp("°")) return f;
    this.next();
    if (this.isOp("°")) throw new ExprError("Znak stopnia „°” stoi dwa razy z rzędu.");
    return (x) => (f(x) * Math.PI) / 180;
  }

  private primary(): Fn {
    const t = this.next();
    if (!t) throw new ExprError("Wzór urywa się na końcu: brakuje liczby albo x.");
    if (t.t === "num") {
      const v = t.v;
      return () => v;
    }
    if (t.t === "id") {
      if (t.v === "x") return (x) => x;
      if (t.v in CONSTS) {
        const v = CONSTS[t.v];
        return () => v;
      }
      const f = FUNCS[t.v];
      if (!this.isOp("(")) throw new ExprError(`Po „${t.v}” dodaj nawias, np. ${t.v}(x).`);
      this.next();
      const arg = this.expr();
      this.expect(")", "Brakuje nawiasu zamykającego „)”.");
      return (x) => f(arg(x));
    }
    switch (t.v) {
      case "(": {
        const f = this.expr();
        this.expect(")", "Brakuje nawiasu zamykającego „)”.");
        return f;
      }
      case "|": {
        this.absDepth += 1;
        const f = this.expr();
        this.absDepth -= 1;
        this.expect("|", "Brakuje drugiej kreski wartości bezwzględnej „|”.");
        return (x) => Math.abs(f(x));
      }
      case "√": {
        const f = this.power();
        return (x) => Math.sqrt(f(x));
      }
      default:
        throw new ExprError(`W tym miejscu nie może stać „${t.v}”.`);
    }
  }

  private expect(v: Op, message: string) {
    if (!this.isOp(v)) throw new ExprError(message);
    this.next();
  }
}

/** Zamienia wzór na funkcję albo zwraca opis błędu po polsku. */
export function parseExpr(input: string): ExprResult {
  const src = prepare(input).trim();
  if (src.length > MAX_LENGTH) return { ok: false, error: `Wzór jest za długi (najwyżej ${MAX_LENGTH} znaków).` };
  try {
    return { ok: true, fn: new Parser(tokenize(src)).parse() };
  } catch (err) {
    if (err instanceof ExprError) return { ok: false, error: err.message };
    throw err;
  }
}

/** Ładny zapis wzoru na ekran: 2x^2 - 1 -> 2x² − 1. */
export function prettyFormula(input: string): string {
  return input
    .trim()
    .replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=\s*/i, "")
    .replace(/\^2(?![\d.,])/g, "²")
    .replace(/\^3(?![\d.,])/g, "³")
    .replace(/\s*\*\s*/g, "·")
    .replace(/sqrt/g, "√")
    .replace(/\bpi\b/g, "π")
    .replace(/-/g, "−");
}
