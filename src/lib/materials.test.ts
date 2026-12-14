import { expect, it } from "vitest";
import { sampleExam } from "./exams/fixtures";
import { accept, reject } from "./exams/ops";
import { examMaterial, presentationMaterial } from "./materials";
import { samplePresentation } from "./presentations/fixtures";
import { DEFAULT_THEME } from "./themes";

it("klasówka: licznik czekających i pasek postępu liczą tylko decyzje o propozycjach AI", () => {
  // 4 propozycje AI czekają, 1 zadanie nauczyciela (nie wymaga decyzji).
  let e = sampleExam();
  let m = examMaterial(e);
  expect(m.pending).toBe(4);
  expect(m.progress).toBe(0);
  expect(m.badge).toBe("1 pkt");

  e = reject(accept(e, "a"), "b");
  m = examMaterial(e);
  expect(m.pending).toBe(2);
  expect(m.progress).toBe(0.5);
  expect(m.stage).toBe("2 zadania, 3 pkt");
  expect(m.href).toBe("/klasowki/e1");
});

it("prezentacja na etapie konspektu nie ma jeszcze postępu, a miniatura dostaje motyw", () => {
  const m = presentationMaterial(samplePresentation(), DEFAULT_THEME);
  expect(m.progress).toBe(0);
  expect(m.pending).toBe(0);
  expect(m.stage).toBe("konspekt: 3 punkty");
  expect(m.badge).toBe("0 slajdów");
  expect(m.theme?.id).toBe(DEFAULT_THEME.id);
});
