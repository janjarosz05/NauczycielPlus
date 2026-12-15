import { describe, expect, it } from "vitest";
import { checkSteps, solveEquation } from "./equations";

const steps = (...texts: string[]) => texts.map((text) => ({ text }));
const problems = (texts: string[]) => checkSteps(steps(...texts)).filter((c) => c.status === "problem");

describe("strażnik kroków: równania", () => {
  it("przyjmuje poprawne rozwiązanie krok po kroku", () => {
    expect(problems(["2x + 3 = 11", "2x = 8", "x = 4"])).toEqual([]);
    const checks = checkSteps(steps("2x + 3 = 11", "2x = 8", "x = 4"));
    expect(checks.map((c) => c.status)).toEqual(["ok", "ok"]);
    expect(checks[0].message).toMatch(/x = 4/);
  });

  it("zgłasza zgubione i nowe rozwiązanie", () => {
    const found = problems(["2x + 3 = 11", "2x = 14", "x = 7"]);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((c) => c.ref === "step:1")).toBe(true);
    expect(found.some((c) => /x = 4/.test(c.message))).toBe(true);
    expect(found.some((c) => /x = 7/.test(c.message))).toBe(true);
  });

  it("zgłasza zgubiony pierwiastek x = 0", () => {
    const found = problems(["x² = 3x", "x = 3"]);
    expect(found).toHaveLength(1);
    expect(found[0].ref).toBe("step:1");
    expect(found[0].message).toMatch(/zgubione rozwiązanie x = 0/);
  });

  it("zgłasza nowy pierwiastek x = −1", () => {
    const found = problems(["sqrt(x + 2) = x", "x + 2 = x²"]);
    expect(found).toHaveLength(1);
    expect(found[0].ref).toBe("step:1");
    expect(found[0].message).toMatch(/nowe rozwiązanie x = −1/);
  });

  it("pokazuje przecinek dziesiętny i prawdziwy minus", () => {
    expect(problems(["2x = 1", "x = 0,5"])).toEqual([]);
    const found = problems(["2x = 1", "x = 0,4"]);
    expect(found.some((c) => c.message.includes("0,5"))).toBe(true);
    expect(problems(["x − 3 = 5", "x = 8"])).toEqual([]);
  });

  it("rozpoznaje zbiór rozwiązań zapisany słowami", () => {
    expect(problems(["x² − 5x + 6 = 0", "(x − 2)(x − 3) = 0", "x = 2 lub x = 3"])).toEqual([]);
    const found = problems(["2x = 4", "x ∈ R"]);
    expect(found).toHaveLength(1);
    expect(found[0].ref).toBe("step:1");
  });

  it("nie porównuje z krokiem, który nie jest równaniem w x przed nim", () => {
    expect(problems(["Odejmujemy 3 od obu stron", "2x = 8", "x = 4"])).toEqual([]);
  });
});

describe("strażnik kroków: rachunki i przekształcenia", () => {
  it("sprawdza rachunek bez x", () => {
    expect(checkSteps(steps("3 · 4 + 2 = 12 + 2 = 14"))).toEqual([
      { status: "ok", ref: "step:0", message: "Krok 1: rachunek się zgadza (14)." },
    ]);
    const found = problems(["3 · 4 + 2 = 15"]);
    expect(found).toHaveLength(1);
    expect(found[0].message).toMatch(/14/);
    expect(found[0].ref).toBe("step:0");
  });

  it("sprawdza przekształcenie wzoru w x", () => {
    expect(problems(["(x + 1)²", "x² + 2x + 1"])).toEqual([]);
    const found = problems(["(x + 1)²", "x² + 1"]);
    expect(found).toHaveLength(1);
    expect(found[0].ref).toBe("step:1");
  });

  it("sprawdza łańcuch wyrażeń w x", () => {
    expect(problems(["(x + 1)² = x² + 2x + 1 = (x + 1)(x + 1)"])).toEqual([]);
    const found = problems(["(x + 1)² = x² + 1 = x² + 2x + 1"]);
    expect(found).toHaveLength(1);
    expect(found[0].ref).toBe("step:0");
  });
});

describe("strażnik kroków: kroki pominięte", () => {
  it("zbiorczo zgłasza jeden krok, którego nie umie sprawdzić", () => {
    const checks = checkSteps(steps("Odejmujemy 3 od obu stron"));
    expect(checks).toEqual([
      {
        status: "unverified",
        ref: "scene",
        message: "Krok 1 aplikacja pominęła: to opis słowny albo zapis, którego nie umie policzyć.",
      },
    ]);
  });

  it("wymienia numery pominiętych kroków", () => {
    const checks = checkSteps(steps("Odejmujemy 3 od obu stron", "2x = 4", "x = 2", "Δ = b² − 4ac"));
    expect(checks.filter((c) => c.status === "problem")).toEqual([]);
    expect(checks[checks.length - 1]).toEqual({
      status: "unverified",
      ref: "scene",
      message: "Kroki 1 i 4 aplikacja pominęła: to opis słowny albo zapis, którego nie umie policzyć.",
    });
  });

  it("pomija nierówności", () => {
    const checks = checkSteps(steps("x < 3"));
    expect(checks.map((c) => c.status)).toEqual(["unverified"]);
  });
});

describe("solveEquation", () => {
  it("znajduje pierwiastki i zbiory bez rozwiązań", () => {
    expect(solveEquation("x + 1", "3")).toEqual({ kind: "roots", roots: [2] });
    expect(solveEquation("1/x", "0")).toEqual({ kind: "none" });
    expect(solveEquation("x", "x")).toEqual({ kind: "all" });
  });

  it("znajduje pierwiastki niewymierne przez połowienie", () => {
    const sol = solveEquation("x^2", "2");
    expect(sol?.kind).toBe("roots");
    if (sol?.kind === "roots") {
      expect(sol.roots).toHaveLength(2);
      expect(sol.roots[0]).toBeCloseTo(-Math.SQRT2, 9);
      expect(sol.roots[1]).toBeCloseTo(Math.SQRT2, 9);
    }
  });

  it("nie traktuje bieguna jako pierwiastka", () => {
    expect(solveEquation("1/x", "-1")).toEqual({ kind: "roots", roots: [-1] });
  });

  it("zwraca null dla funkcji okresowej i dla niezrozumiałego wzoru", () => {
    expect(solveEquation("sin(x)", "0")).toBeNull();
    expect(solveEquation("x + y", "1")).toBeNull();
  });
});

describe("strażnik kroków: szkolne dopiski do przekształceń", () => {
  it("„/ −3” i „/:4” po równaniu to dopisek, a nie dzielenie", () => {
    const checks = checkSteps([{ text: "4x + 3 = 11 / −3" }, { text: "4x = 8 /:4" }, { text: "x = 2" }]);
    expect(checks.filter((c) => c.status === "problem")).toEqual([]);
    expect(checks.filter((c) => c.status === "ok")).toHaveLength(2);
  });
});
