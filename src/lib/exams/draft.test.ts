import { describe, expect, it } from "vitest";
import { afterAnswerLetter, keyText, sameDraft, tidyTask } from "./draft";
import { draft } from "./fixtures";

const closed = (options: string[], answer: string) => draft("Kto?", { type: "zamkniete", options, answer });

describe("zadanie z formularza", () => {
  it("klucz idzie za zaznaczoną odpowiedzią, gdy puste pole przesuwa litery", () => {
    expect(tidyTask(closed(["król", "", "sejm", "senat"], "C"))).toMatchObject({ options: ["król", "sejm", "senat"], answer: "B" });
    expect(tidyTask(closed(["", "sejm", " ", "senat"], "Odp. D"))).toMatchObject({ options: ["sejm", "senat"], answer: "Odp. B" });
    expect(tidyTask(closed(["król", "sejm"], "A"))).toMatchObject({ options: ["król", "sejm"], answer: "A" });
  });

  it("zaznaczone puste pole nie zamienia się po cichu w inną odpowiedź", () => {
    expect(tidyTask(closed(["król", "", "sejm"], "B")).answer).toBe("");
  });

  it("zadanie, które nie jest zamknięte, nie niesie ukrytych odpowiedzi", () => {
    const d = tidyTask({ ...closed(["a", "b"], "A"), type: "otwarte", content: " Opisz. ", answer: " Linia 1\nLinia 2 " });
    expect("options" in d).toBe(false);
    expect(d).toMatchObject({ content: "Opisz.", answer: "Linia 1\nLinia 2" });
  });
});

describe("klucz dla nauczyciela", () => {
  it("przy samej literze dopisuje treść odpowiedzi, a własnego dopisku nie rusza", () => {
    expect(keyText(closed(["król", "sejm"], "B"))).toBe("B. sejm");
    expect(keyText(closed(["król", "", "sejm"], "b)"))).toBe("B. sejm");
    expect(keyText(closed(["król", "sejm"], "B, bo tak mówi konstytucja"))).toBe("B, bo tak mówi konstytucja");
    expect(keyText(closed(["król", "sejm"], "D"))).toBe("D");
    expect(keyText(draft("x", { answer: "B" }))).toBe("B");
  });

  it("odczytuje, co stoi po literze", () => {
    expect(["B", "b)", "Odp. C", "A. fotosynteza", "C – sejm"].map(afterAnswerLetter)).toEqual(["", "", "", "fotosynteza", "sejm"]);
  });
});

describe("czy to to samo zadanie", () => {
  it("nie liczą się puste odpowiedzi, spacje i kolejność pól, a liczy się treść, klucz i punkty", () => {
    const a = closed(["a", "b", "c"], "A");
    expect(sameDraft(a, { ...closed(["a ", "b", "c", ""], "A "), source: "cytat" })).toBe(true);
    expect(sameDraft(a, closed(["a", "c", "b"], "A"))).toBe(false);
    expect(sameDraft(a, { ...a, points: 3 })).toBe(false);
    expect(sameDraft(a, { ...a, answer: "B" })).toBe(false);
  });
});
