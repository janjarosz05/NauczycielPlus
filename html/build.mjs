// Składa wersję HTML z kawałków w html/src/ w jeden plik: html/nauczyciel-plus.html.
//
// Dlaczego jeden plik: nauczyciel dostaje coś, co otwiera w przeglądarce, bez instalacji i serwera.
// Dlaczego kawałki: łatwiej czytać i poprawiać kod podzielony na tematy.
//
// Skrypt liczy też skróty SHA-256 skryptu i stylów i wpisuje je do Content-Security-Policy.
// Przeglądarka uruchomi tylko ten skrypt i te style, których skrót się zgadza, a połączyć się
// pozwoli tylko z api.openai.com. To ogranicza szkody, gdyby ktoś podrzucił stronie obcy kod.
//
// Użycie:  node html/build.mjs          (buduje)
//          node html/build.mjs --check  (sprawdza, czy zbudowany plik jest aktualny; dla CI)
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "src");
const out = join(here, "nauczyciel-plus.html");

const read = (name) => readFileSync(join(src, name), "utf8");
const sha = (text) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;

const scripts = readdirSync(src)
  .filter((f) => /^\d\d-.*\.js$/.test(f))
  .sort();
// Jeden skrypt, kawałki po kolei. Każdy kawałek zaczyna się komentarzem z nazwą pliku.
const script = "\n" + scripts.map((f) => `// ===== ${f} =====\n${read(f).trimEnd()}\n`).join("\n");
const style = "\n" + read("styles.css").trimEnd() + "\n";

if (script.includes("</script") || style.includes("</style")) {
  throw new Error("Kod nie może zawierać </script ani </style, bo zamknąłby znacznik za wcześnie.");
}

const csp = [
  "default-src 'none'",
  `script-src ${sha(script)}`,
  `style-src ${sha(style)}`,
  "connect-src https://api.openai.com",
  "img-src data: blob:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const html = read("shell.html")
  .replace("%CSP%", csp)
  .replace("%STYLE%", () => style)
  .replace("%SCRIPT%", () => script);

if (process.argv.includes("--check")) {
  const current = readFileSync(out, "utf8");
  if (current !== html) {
    console.error("html/nauczyciel-plus.html jest nieaktualny. Uruchom: node html/build.mjs");
    process.exit(1);
  }
  console.log("html/nauczyciel-plus.html jest aktualny.");
} else {
  writeFileSync(out, html);
  console.log(`Zbudowano html/nauczyciel-plus.html (${Math.round(html.length / 1024)} KB, ${scripts.length} części skryptu).`);
}
