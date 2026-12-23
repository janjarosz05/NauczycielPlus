import { describe, expect, it } from "vitest";
import { placeNear } from "./place";

const view = { width: 1000, height: 700 };
const at = (top: number, left = 100) => ({ top, bottom: top + 44, left, width: 200 });

describe("placeNear", () => {
  it("kładzie listę pod przyciskiem", () => {
    expect(placeNear(at(100), { width: 200, height: 150 }, view)).toEqual({ top: 150, left: 100, maxHeight: 542 });
  });

  it("przy dole okna kładzie ją nad przyciskiem", () => {
    expect(placeNear(at(600), { width: 200, height: 150 }, view).top).toBe(600 - 6 - 150);
  });

  it("za długą listę ogranicza do wolnego miejsca zamiast wypuszczać za okno", () => {
    const p = placeNear(at(300), { width: 200, height: 2000 }, view);
    expect(p.maxHeight).toBe(700 - 344 - 6 - 8);
    expect(p.top + p.maxHeight).toBeLessThanOrEqual(view.height - 8);
  });

  it("nie wychodzi poza lewą ani prawą krawędź", () => {
    expect(placeNear(at(100, 900), { width: 300, height: 100 }, view).left).toBe(1000 - 8 - 300);
    expect(placeNear(at(100, -50), { width: 300, height: 100 }, view).left).toBe(8);
  });

  it("w bardzo niskim oknie lista zostaje w kadrze", () => {
    const p = placeNear(at(60), { width: 200, height: 400 }, { width: 360, height: 180 });
    expect(p.top).toBeGreaterThanOrEqual(8);
    expect(p.maxHeight).toBe(132);
    expect(p.top + p.maxHeight).toBeLessThanOrEqual(180);
  });

  it("dymek staje nad elementem i na jego środku, a przy górnej krawędzi pod nim", () => {
    const tip = { width: 100, height: 30 };
    expect(placeNear(at(100), tip, view, { prefer: "above", center: true })).toMatchObject({ top: 64, left: 150 });
    expect(placeNear(at(4), tip, view, { prefer: "above", center: true }).top).toBe(54);
  });
});
