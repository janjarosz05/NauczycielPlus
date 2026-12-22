import { describe, expect, it } from "vitest";
import { checkChronology, dateKey } from "./dates";

const ev = (...dates: string[]) => dates.map((date) => ({ date, label: "x" }));

describe("rozpoznawanie dat", () => {
  it("rozpoznaje pojedyncze lata, także z „r.”, „w” i „ok.”", () => {
    expect(dateKey("1410")).toEqual({ from: 1410, to: 1411 });
    expect(dateKey("1410 r.")).toEqual({ from: 1410, to: 1411 });
    expect(dateKey("w 1410 r.")).toEqual({ from: 1410, to: 1411 });
    expect(dateKey("ok. 1000")).toEqual({ from: 1000, to: 1001 });
  });

  it("liczy ery astronomicznie: p.n.e. to 1 − n", () => {
    expect(dateKey("490 p.n.e.")).toEqual({ from: -489, to: -488 });
    expect(dateKey("490 pne")).toEqual({ from: -489, to: -488 });
    expect(dateKey("490 przed naszą erą")).toEqual({ from: -489, to: -488 });
    expect(dateKey("1 p.n.e.")).toEqual({ from: 0, to: 1 });
    expect(dateKey("79 n.e.")).toEqual({ from: 79, to: 80 });
  });

  it("sortuje p.n.e. przed n.e.", () => {
    const bc = dateKey("490 p.n.e.");
    const ad = dateKey("79 n.e.");
    expect(bc && ad && bc.from < ad.from).toBe(true);
  });

  it("rozpoznaje zakresy lat", () => {
    expect(dateKey("1914–1918")).toEqual({ from: 1914, to: 1919 });
    expect(dateKey("1914-1918")).toEqual({ from: 1914, to: 1919 });
    expect(dateKey("1914 – 1918 r.")).toEqual({ from: 1914, to: 1919 });
    expect(dateKey("1500–1450 p.n.e.")).toEqual({ from: -1499, to: -1448 });
  });

  it("rozpoznaje wieki zapisane rzymskimi cyframi", () => {
    expect(dateKey("XVIII w.")).toEqual({ from: 1701, to: 1801 });
    expect(dateKey("XVIII wiek")).toEqual({ from: 1701, to: 1801 });
    expect(dateKey("w XVIII wieku")).toEqual({ from: 1701, to: 1801 });
    expect(dateKey("V w. p.n.e.")).toEqual({ from: -499, to: -399 });
  });

  it("wiek XVIII zawiera rok 1750", () => {
    const r = dateKey("XVIII w.");
    expect(r && r.from <= 1750 && 1750 < r.to).toBe(true);
  });

  it("rozpoznaje połowy wieku", () => {
    expect(dateKey("I poł. XVII w.")).toEqual({ from: 1601, to: 1651 });
    expect(dateKey("pierwsza połowa XVII wieku")).toEqual({ from: 1601, to: 1651 });
    expect(dateKey("II poł. XVII w.")).toEqual({ from: 1651, to: 1701 });
  });

  it("rozpoznaje przełom, początek i koniec wieku", () => {
    expect(dateKey("przełom XIX i XX w.")).toEqual({ from: 1891, to: 1911 });
    expect(dateKey("początek XX w.")).toEqual({ from: 1901, to: 1921 });
    expect(dateKey("koniec XIX w.")).toEqual({ from: 1881, to: 1901 });
  });

  it("rozpoznaje dziesięciolecia z wiekiem", () => {
    expect(dateKey("lata 20. XX w.")).toEqual({ from: 1920, to: 1930 });
  });

  it("rozpoznaje dni zapisane słownie i liczbowo", () => {
    const day = (from: number) => ({ from: 1410 + from / 366, to: 1410 + (from + 1) / 366 });
    const expected = day(196);
    for (const text of ["15 lipca 1410", "15 lipca 1410 r."]) {
      const r = dateKey(text);
      expect(r?.from).toBeCloseTo(expected.from, 10);
      expect(r?.to).toBeCloseTo(expected.to, 10);
    }
  });

  it("rozpoznaje dni z rzymskim miesiącem i zapisem liczbowym", () => {
    const from = 1939 + 244 / 366;
    for (const text of ["1 IX 1939", "1.09.1939", "01.09.1939"]) {
      const r = dateKey(text);
      expect(r?.from).toBeCloseTo(from, 10);
      expect(r?.to).toBeCloseTo(from + 1 / 366, 10);
    }
  });

  it("rozpoznaje miesiąc w dopełniaczu i w mianowniku", () => {
    for (const text of ["lipiec 1410", "lipca 1410"]) {
      const r = dateKey(text);
      expect(r?.from).toBeCloseTo(1410 + 182 / 366, 10);
      expect(r?.to).toBeCloseTo(1410 + 213 / 366, 10);
    }
  });

  it("nie zgaduje: „lata 20.” bez wieku nie jest rozpoznane", () => {
    expect(dateKey("lata 20.")).toBeNull();
  });

  it("nie zgaduje: nieznane zapisy zwracają null", () => {
    expect(dateKey("za Piastów")).toBeNull();
    expect(dateKey("ok. połowy wieku")).toBeNull();
    expect(dateKey("")).toBeNull();
  });
});

describe("kolejność dat na osi", () => {
  it("uznaje rosnące daty za poprawne", () => {
    const checks = checkChronology(ev("1410", "1569", "1795"));
    expect(checks).toEqual([
      { status: "ok", ref: "scene", message: "Daty są w kolejności od najwcześniejszej (sprawdzone wszystkie: 3)." },
    ]);
  });

  it("zgłasza problem, gdy późniejsze wydarzenie ma wcześniejszą datę", () => {
    const checks = checkChronology(ev("1569", "1410"));
    const problem = checks.find((c) => c.status === "problem");
    expect(problem).toEqual({
      status: "problem",
      ref: "date:1",
      message: "Data 2. wydarzenia (1410) jest wcześniejsza niż data 1. wydarzenia (1569), a na osi stoi dalej.",
    });
    expect(checks.some((c) => c.status === "ok")).toBe(false);
  });

  it("oznacza jako do sprawdzenia nakładające się daty", () => {
    const checks = checkChronology(ev("1569", "XVI w."));
    expect(checks).toContainEqual({
      status: "unverified",
      ref: "date:1",
      message: "Daty 1. i 2. wydarzenia nachodzą na siebie (1569 i XVI w.), więc ich kolejności nie da się ocenić.",
    });
    expect(checks.some((c) => c.status === "problem")).toBe(false);
  });

  it("pokazuje komunikat o nakładaniu dla trzech wydarzeń", () => {
    const checks = checkChronology(ev("1410", "1569", "XVI w."));
    expect(checks).toContainEqual({
      status: "unverified",
      ref: "date:2",
      message: "Daty 2. i 3. wydarzenia nachodzą na siebie (1569 i XVI w.), więc ich kolejności nie da się ocenić.",
    });
  });

  it("uznaje wiek przed rokiem z tego wieku za poprawny", () => {
    const checks = checkChronology(ev("XVI w.", "1569"));
    expect(checks.some((c) => c.status === "problem" || c.status === "unverified")).toBe(false);
    expect(checks.some((c) => c.status === "ok")).toBe(true);
  });

  it("porównuje dni w jednym miesiącu", () => {
    expect(checkChronology(ev("1 września 1939", "17 września 1939"))).toEqual([
      { status: "ok", ref: "scene", message: "Daty są w kolejności od najwcześniejszej (sprawdzone wszystkie: 2)." },
    ]);
    const reversed = checkChronology(ev("17 września 1939", "1 września 1939"));
    expect(reversed.find((c) => c.status === "problem")?.ref).toBe("date:1");
  });

  it("zbiorczo zgłasza nierozpoznane daty i nie psuje porównania pozostałych", () => {
    const checks = checkChronology(ev("1569", "za Piastów", "1410"));
    expect(checks).toContainEqual({
      status: "unverified",
      ref: "scene",
      message: "Aplikacja nie rozpoznała daty: „za Piastów”. Jej miejsce sprawdź samodzielnie.",
    });
    expect(checks).toContainEqual(expect.objectContaining({ status: "problem", ref: "date:2" }));
  });

  it("zlicza sprawdzone daty, gdy część jest nierozpoznana", () => {
    const checks = checkChronology(ev("1410", "ok. połowy wieku", "1569", "1795"));
    expect(checks).toContainEqual({
      status: "ok",
      ref: "scene",
      message: "Daty są w kolejności od najwcześniejszej (sprawdzone: 3 z 4).",
    });
  });

  it("zbiera kilka nierozpoznanych dat w jednym komunikacie", () => {
    const checks = checkChronology(ev("za Piastów", "ok. połowy wieku", "1410", "1569"));
    expect(checks).toContainEqual({
      status: "unverified",
      ref: "scene",
      message: "Aplikacja nie rozpoznała dat: „za Piastów”, „ok. połowy wieku”. Ich kolejność sprawdź samodzielnie.",
    });
  });

  it("nie zwraca kolejności, gdy jest tylko jedna rozpoznana data", () => {
    const checks = checkChronology(ev("1410", "za Piastów"));
    expect(checks.some((c) => c.status === "ok")).toBe(false);
  });
});

describe("strażnik osi czasu: skróty i nakładanie", () => {
  it("skrót „1939–45” to lata 1939–1945, a „1998–02” to 1998–2002", () => {
    expect(dateKey("1939–45")).toEqual({ from: 1939, to: 1946 });
    expect(dateKey("1998–02")).toEqual({ from: 1998, to: 2003 });
  });

  it("gdy kolejności nie da się ocenić, strażnik nie twierdzi, że daty są w kolejności", () => {
    const checks = checkChronology([
      { date: "1410", label: "a" },
      { date: "1569", label: "b" },
      { date: "XVI w.", label: "c" },
    ]);
    expect(checks.map((c) => c.status)).toEqual(["unverified"]);
  });
});
