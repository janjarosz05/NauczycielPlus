import { describe, expect, it } from "vitest";
import { contentHeight, layoutPreview, paginate, writingHeight, type Block } from "./preview";
import { ADAPTED_STYLE, sheetStyleOf } from "./sheetStyle";

const plain = sheetStyleOf("klasyczny");
const open = (text: number, points = 1): Block => ({ text, task: { type: "otwarte", points } });

describe("podgląd arkusza: podział na strony", () => {
  it("krótki arkusz to jedna strona", () => {
    expect(paginate([{ text: 100 }, open(40)], plain).starts).toEqual([0]);
  });

  it("zadanie, które się nie mieści, przechodzi w całości na następną stronę", () => {
    const half = contentHeight(plain) / 2;
    expect(paginate([{ text: half }, { text: half + 1 }, { text: 10 }], plain).starts).toEqual([0, 1]);
  });

  it("blok wyższy niż strona nie robi pustej pierwszej strony", () => {
    expect(paginate([{ text: contentHeight(plain) + 50 }, { text: 10 }], plain).starts).toEqual([0, 1]);
  });

  it("miejsce na pisanie: linie, kratka i nic przy zadaniu zamkniętym", () => {
    expect(writingHeight({ type: "otwarte", points: 1 }, plain)).toBe(5 * 24 + 4);
    expect(writingHeight({ type: "zamkniete", points: 1 }, plain)).toBe(0);
    expect(writingHeight({ type: "obliczeniowe", points: 1 }, sheetStyleOf("kratka"))).toBeGreaterThan(100);
  });

  it("końcówka na drugiej stronie: arkusz układa się ciaśniej i zostaje jedna kartka", () => {
    const blocks = [{ text: 120 }, open(40), open(40), open(40), open(30)];
    expect(paginate(blocks, plain).starts).toHaveLength(2);
    const fitted = layoutPreview(blocks, plain, true);
    expect(fitted.starts).toEqual([0]);
    expect(fitted.level).toBeGreaterThan(0);
  });

  it("klucza i wersji dostosowanej nie ściskamy", () => {
    const blocks = [{ text: 120 }, open(60), open(60), open(60)];
    expect(layoutPreview(blocks, ADAPTED_STYLE, false).level).toBe(0);
  });
});
