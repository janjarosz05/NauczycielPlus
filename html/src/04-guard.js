// Strażnik klucza i skala ocen: zwykła logika, bez AI.
//
// Strażnik liczy to, co da się policzyć: rachunek („Oblicz: 12 · 5 + 3”) albo równanie liniowe
// („Rozwiąż równanie: 3x − 5 = 10”) i porównuje z liczbą w kluczu. W zadaniach zamkniętych
// sprawdza, czy klucz wskazuje istniejącą odpowiedź i czy odpowiedzi się nie powtarzają.
// Niczego nie zmienia ani nie blokuje: tylko mówi, co zauważył. Decyzja zostaje przy nauczycielu.

const LETTERS = "ABCDEFGH";

/** „B”, „b)”, „Odp. C”, „Odpowiedź: D” → indeks odpowiedzi (A = 0) albo null. */
function answerIndex(answer) {
  const m = /^\s*(?:odp(?:owiedź|\.)?\s*:?\s*)?\(?([a-h])(?=$|[\s).:,;])/i.exec(answer || "");
  return m ? LETTERS.indexOf(m[1].toUpperCase()) : null;
}

/**
 * Wyrażenie liniowe względem x jako para [a, b] = a·x + b. Parser bez eval:
 * liczby (także z przecinkiem), x, + − · × * : / ^2 nie, nawiasy, mnożenie przez sklejenie („3x”, „2(x+1)”).
 * Zwraca null, gdy wyrażenie nie jest liniowe albo ma coś, czego parser nie zna.
 */
function parseLinear(text) {
  const src = text
    .replace(/[−–—]/g, "-")
    .replace(/[·×⋅]/g, "*")
    .replace(/÷/g, "/")
    .replace(/\s+/g, "");
  let i = 0;
  const peek = () => src[i];
  const fail = () => {
    throw new Error("parse");
  };
  function number() {
    const m = /^\d+(?:[.,]\d+)?/.exec(src.slice(i));
    if (!m) fail();
    i += m[0].length;
    return [0, Number(m[0].replace(",", "."))];
  }
  function atom() {
    const c = peek();
    if (c === "(") {
      i++;
      const v = expr();
      if (peek() !== ")") fail();
      i++;
      return v;
    }
    if (c === "x" || c === "X") {
      i++;
      return [1, 0];
    }
    if (c === "-") {
      i++;
      const v = atom();
      return [-v[0], -v[1]];
    }
    if (c !== undefined && /\d/.test(c)) return number();
    return fail();
  }
  function mul(p, q) {
    if (p[0] !== 0 && q[0] !== 0) fail(); // x·x: to już nie jest równanie liniowe
    return [p[0] * q[1] + q[0] * p[1], p[1] * q[1]];
  }
  function term() {
    let v = atom();
    for (;;) {
      const c = peek();
      if (c === "*") {
        i++;
        v = mul(v, atom());
      } else if (c === "/" || c === ":") {
        i++;
        const q = atom();
        if (q[0] !== 0 || q[1] === 0) fail();
        v = [v[0] / q[1], v[1] / q[1]];
      } else if (c === "(" || c === "x" || c === "X") {
        v = mul(v, atom()); // mnożenie przez sklejenie
      } else return v;
    }
  }
  function expr() {
    let v = term();
    for (;;) {
      const c = peek();
      if (c === "+") {
        i++;
        const q = term();
        v = [v[0] + q[0], v[1] + q[1]];
      } else if (c === "-") {
        i++;
        const q = term();
        v = [v[0] - q[0], v[1] - q[1]];
      } else return v;
    }
  }
  try {
    const v = expr();
    return i === src.length ? v : null;
  } catch {
    return null;
  }
}

/**
 * Czego oczekuje treść zadania: { value, calc, equation } albo null, gdy nie ma czego policzyć.
 * Szuka po dwukropku („Oblicz: …”, „Rozwiąż równanie: …”), a potem w ciągach znaków
 * wyglądających na rachunek.
 */
function expectedFromQuestion(content) {
  const text = String(content || "").replace(/[−–—]/g, "-");
  // Rachunek liczymy tylko wtedy, gdy treść o niego prosi („Oblicz”, „Ile…”, „Rozwiąż”) albo ma „=”.
  // Inaczej np. „wspólny mianownik ułamków 1/4 i 1/6” wyglądałby jak dzielenie.
  const asksToCompute = /(^|[^a-ząćęłńóśźż])(oblicz|rozwiąż|ile|wartość|wynik)/i.test(text);
  const candidates = [];
  const colon = text.indexOf(":");
  if (colon >= 0) candidates.push(text.slice(colon + 1));
  for (const m of text.matchAll(/[0-9xX(][0-9xX\s.,+\-*·×⋅/:=()]*[0-9xX)]/g)) candidates.push(m[0]);
  for (let raw of candidates) {
    raw = raw.trim().replace(/[.?!;]+$/, "").trim();
    if (!/[+\-*·×⋅/:=]/.test(raw) || !/\d/.test(raw)) continue;
    if (/^-?\d+(?:[.,]\d+)?\s*\/\s*\d+(?:[.,]\d+)?$/.test(raw)) continue; // sam ułamek to liczba, nie rachunek
    if (!raw.includes("=") && !asksToCompute) continue;
    if (raw.includes("=")) {
      const sides = raw.split("=");
      if (sides.length !== 2) continue;
      const L = parseLinear(sides[0]);
      const R = parseLinear(sides[1]);
      if (!L || !R) continue;
      const a = L[0] - R[0];
      const b = R[1] - L[1];
      if (a === 0) continue;
      const value = b / a;
      return { value, equation: true, calc: `rozwiązanie równania to x = ${plNum(value)}` };
    }
    const v = parseLinear(raw);
    if (!v || v[0] !== 0) continue;
    return { value: v[1], equation: false, calc: `${raw.replace(/\s+/g, " ")} = ${plNum(v[1])}` };
  }
  return null;
}

/** Liczba z klucza: ta po ostatnim „=” albo jedyna liczba. „x = 5” → 5, „24 cm²” → 24, „3/4” → 0,75. */
function keyNumber(answer) {
  const s = String(answer || "").replace(/[−–—]/g, "-").replace(/²|³/g, "");
  const tail = s.includes("=") ? s.slice(s.lastIndexOf("=") + 1) : s;
  const found = [...tail.matchAll(/-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?/g)].map((m) => m[0]);
  if (found.length !== 1) return null;
  const [a, b] = found[0].split("/").map((x) => Number(x.trim().replace(",", ".")));
  const value = b === undefined ? a : a / b;
  if (!Number.isFinite(value)) return null;
  const decimals = b === undefined ? found[0].split(/[.,]/)[1]?.length || 0 : 0;
  return { value, decimals };
}

function keyMatches(key, expected) {
  const tol = key.decimals > 0 ? 0.5 * 10 ** -key.decimals + 1e-12 : 1e-9 * Math.max(1, Math.abs(expected));
  return Math.abs(key.value - expected) <= tol;
}

/**
 * Sprawdza jedno zadanie. Wynik: lista { status: "ok" | "problem" | "unverified", message }.
 * Pusta lista znaczy: nie ma tu czego policzyć (np. zadanie z biologii).
 */
function checkTask(d) {
  if (!d) return [];
  if (d.type === "zamkniete") {
    const options = (d.options || []).map((o) => String(o).trim()).filter(Boolean);
    if (options.length < 2) return [{ status: "problem", message: "Zadanie zamknięte ma mniej niż dwie odpowiedzi." }];
    const out = [];
    const idx = answerIndex(d.answer);
    const range = `A–${LETTERS[options.length - 1]}`;
    if (idx === null || idx >= options.length) {
      out.push({
        status: "problem",
        message: String(d.answer || "").trim()
          ? `Klucz „${String(d.answer).trim()}” nie wskazuje żadnej z odpowiedzi ${range}.`
          : `Brak klucza: wpisz literę poprawnej odpowiedzi (${range}).`,
      });
    }
    const seen = new Map();
    options.forEach((o, i) => {
      const k = o.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(k)) out.push({ status: "problem", message: `Odpowiedzi ${LETTERS[seen.get(k)]} i ${LETTERS[i]} są takie same.` });
      else seen.set(k, i);
    });
    if (!out.length && idx !== null) {
      const exp = expectedFromQuestion(d.content);
      if (exp) {
        const key = keyNumber(options[idx]);
        if (key && !keyMatches(key, exp.value)) {
          out.push({ status: "problem", message: `Klucz wskazuje ${LETTERS[idx]} (${options[idx]}), a ${exp.calc}.` });
        } else if (key) {
          out.push({ status: "ok", message: `Klucz się zgadza: ${exp.calc}.` });
        }
      }
    }
    return out;
  }
  if (d.type === "obliczeniowe") {
    const exp = expectedFromQuestion(d.content);
    if (!exp) return [];
    const key = keyNumber(d.answer);
    if (!key) {
      return [
        {
          status: "unverified",
          message: `W treści jest ${exp.equation ? "równanie" : "rachunek"}, ale klucz nie podaje jednej liczby, więc strażnik go nie porównał.`,
        },
      ];
    }
    if (keyMatches(key, exp.value)) return [{ status: "ok", message: `Klucz się zgadza: ${exp.calc}.` }];
    return [{ status: "problem", message: `Klucz podaje ${plNum(key.value)}, a ${exp.calc}.` }];
  }
  return [];
}

// ---- Skala ocen ----

/** Błędy skali po polsku. Pusta lista: skala jest poprawna. */
function scaleProblems(scale) {
  const out = [];
  if (!Array.isArray(scale) || scale.length < 2) return ["Skala potrzebuje co najmniej dwóch ocen."];
  scale.forEach((g, i) => {
    const from = Number(g && g.from);
    const name = g && String(g.label || "").trim() ? `„${String(g.label).trim()}”` : `nr ${i + 1}`;
    if (!g || !String(g.label || "").trim()) out.push(`Ocena nr ${i + 1} nie ma nazwy.`);
    if (!Number.isFinite(from) || from < 0 || from > 100) out.push(`Próg oceny ${name} musi być od 0 do 100%.`);
    else if (i === 0 && from !== 0) out.push(`Najniższa ocena (${name}) musi zaczynać się od 0%.`);
    else if (i > 0 && from <= Number(scale[i - 1].from)) out.push(`Próg oceny ${name} musi być wyższy niż poprzedni.`);
  });
  return out;
}

/**
 * Skala w punktach dla klasówki o sumie `total`. Ocena należy się od pełnego progu:
 * przy 20 pkt i progu 30% potrzeba 6 pkt. Krok 1 pkt, a gdy są połówki punktów, 0,5.
 */
function gradeTable(scale, total, step = 1) {
  if (!(total > 0)) return [];
  const mins = scale.map((g) => Math.max(0, Math.ceil((total * g.from) / 100 / step - 1e-9) * step));
  return scale.map((g, i) => {
    const min = mins[i];
    const max = i === scale.length - 1 ? total : mins[i + 1] - step;
    return { label: g.label, from: g.from, min, max, reachable: max >= min - 1e-9 };
  });
}

const pointRange = (row) =>
  !row.reachable ? "—" : Math.abs(row.max - row.min) < 1e-9 ? plNum(row.min) : `${plNum(row.min)}–${plNum(row.max)}`;
