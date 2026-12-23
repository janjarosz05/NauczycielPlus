/**
 * Zwykłe pola formularza nad tekstem sceny: czytają i podmieniają jedną wartość („tytuł”, „czas”),
 * a reszta tekstu zostaje znak w znak, także z błędami, które nauczyciel ma dopiero poprawić.
 */
import { commandOf } from "./code";

export type SceneField = "tytul" | "czas";

/** Początek linii do dwukropka i jednej spacji za nim, potem wartość. */
const LINE = /^([^:]*:[ \t]?)(.*)$/;

/** Wartość z pierwszej linii z tym poleceniem (ze spacjami na końcu, żeby dało się pisać dalej). Null: nie ma takiej linii. */
export function readField(code: string, field: SceneField): string | null {
  const line = code.split(/\r?\n/).find((l) => commandOf(l) === field);
  return line === undefined ? null : (LINE.exec(line)?.[2] ?? "");
}

/** Tekst sceny z nową wartością w tej jednej linii. Bez takiej linii oddaje tekst bez zmian. */
export function writeField(code: string, field: SceneField, value: string): string {
  // Z zachowanymi znakami końca linii: parzyste elementy to linie, nieparzyste to przerwy między nimi.
  const parts = code.split(/(\r?\n)/);
  const i = parts.findIndex((l, n) => n % 2 === 0 && commandOf(l) === field);
  if (i < 0) return code;
  const head = LINE.exec(parts[i])![1];
  // Pole jest jednowierszowe: wklejony tekst z nowymi liniami nie może dopisać scenie poleceń.
  const one = value.replace(/[\r\n]+/g, " ");
  parts[i] = `${head.endsWith(":") && one ? `${head} ` : head}${one}`;
  return parts.join("");
}
