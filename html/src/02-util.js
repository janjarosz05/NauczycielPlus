// Drobne narzędzia. Najważniejsze: h() buduje elementy strony.
//
// Zasada bezpieczeństwa: tekst od AI i z importowanych plików trafia na stronę wyłącznie jako
// tekst (textContent / węzły tekstowe), nigdy jako HTML. Dzięki temu AI nie może „wstrzyknąć”
// na stronę skryptu, który ukradłby klucz API. W całym kodzie nie ma innerHTML.

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Właściwości ustawiane jako pola elementu, a nie atrybuty. */
const PROPS = new Set(["value", "checked", "disabled", "hidden", "open", "selected", "indeterminate", "required", "multiple"]);

/**
 * h("button", { class: "btn", onClick: fn }, "Tekst") → element.
 * Dzieci: elementy, teksty, liczby, tablice; null/false są pomijane.
 */
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = String(v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      // Zmienne i właściwości CSS przez CSSOM: polityka CSP blokuje atrybut style, ale nie to.
      else if (k === "style") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? "" : String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

/** Krótki, losowy identyfikator (litery i cyfry). */
function uid() {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return (a[0].toString(36) + a[1].toString(36)).slice(0, 10);
}

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("Przerwano", "AbortError"));
    });
  });

/** Uruchamia fn dla każdego elementu, najwyżej `limit` naraz. */
async function pool(items, limit, fn) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

/** Polska odmiana: plural(5, "zadanie", "zadania", "zadań") → "zadań". */
function plural(n, one, few, many) {
  if (n === 1) return one;
  const d = n % 10;
  const dd = n % 100;
  return d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? few : many;
}

const plNum = (n) => String(Math.round(n * 100) / 100).replace(".", ",");

const timeHHMM = (date = new Date()) => date.toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });

const dateShort = (ms) =>
  new Date(ms).toLocaleDateString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const todayKey = () => new Date().toISOString().slice(0, 10);

/** Kwota w USD z dwiema cyframi znaczącymi: 0,0017 USD. */
function usd(x) {
  if (!x) return "0 USD";
  return `${x.toLocaleString("pl-PL", { maximumSignificantDigits: 2 })} USD`;
}

/** Tylko adresy http(s): odnośnik od AI nie może uruchomić kodu (javascript:). */
function safeUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Komunikat dla czytników ekranu. Czyści region i wpisuje tekst po chwili, żeby czytnik go zauważył. */
function announce(msg) {
  const r = $("#sr-status");
  r.textContent = "";
  setTimeout(() => (r.textContent = msg), 100);
}

function announceError(msg) {
  const r = $("#sr-alert");
  r.textContent = "";
  setTimeout(() => (r.textContent = msg), 100);
}

/** Kopiuje tekst do schowka. Gdy przeglądarka nie pozwala, zwraca false. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h("textarea", { class: "sr-only", value: text });
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

/** Pobranie pliku wygenerowanego w przeglądarce. */
function downloadFile(name, text, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Proste ostrzeżenia o danych osobowych przed wysłaniem tekstu do AI. */
function piiWarnings(text) {
  const out = [];
  if (/(^|\D)\d{11}(\D|$)/.test(text)) out.push("11-cyfrowy numer (to może być PESEL)");
  if (/[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text)) out.push("adres e-mail");
  if (/(^|\D)(\d{3}[ -]?\d{3}[ -]?\d{3})(\D|$)/.test(text.replace(/\d{11}/g, ""))) out.push("numer telefonu");
  return out;
}
