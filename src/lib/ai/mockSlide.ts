/** Slajdy udawanego AI: układ dobrany do tytułu punktu konspektu, treść szablonowa. */
import { writeSlide, type SlideBody } from "../presentations/layouts";
import type { SlideDraft } from "../types";
import type { ProposeSlideInput } from "./provider";

const PL: Record<string, string> = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
const plain = (s: string) => s.toLowerCase().replace(/[ąćęłńóśźż]/g, (c) => PL[c]);

function body({ topic, item, rejected }: ProposeSlideInput, variant: number): SlideBody {
  // Nauczyciel może poprosić o układ słowami, odrzucając poprzednią wersję („zrób z tego oś czasu”).
  const p = plain(`${rejected?.at(-1)?.reason ?? ""} ${item.title}`);
  if (/(os czasu|\bdat|kiedy|chronolog|wydarze)/.test(p)) {
    return {
      layout: "os-czasu",
      events: [
        { date: "I etap", label: "Tło i przyczyny" },
        { date: "II etap", label: "Pierwsze wydarzenia" },
        { date: "III etap", label: "Przełom" },
        { date: "IV etap", label: "Skutki" },
      ],
    };
  }
  if (/(krok po kroku|przyczyn|skut|dlaczego|jak doszlo|schemat|proces)/.test(p)) {
    return { layout: "schemat", items: ["Co było na początku", "Co się zmieniło", "Do czego to doprowadziło", "Co z tego zostało"] };
  }
  if (/(porownan|roznic|blad|bled|\bvs\b)/.test(p)) {
    return {
      layout: "porownanie",
      left: "Częsty błąd",
      right: "Jak jest naprawdę",
      rows: [
        ["Mylenie podobnych pojęć", "Każde pojęcie ma swoją definicję"],
        ["Wnioski bez sprawdzenia", "Najpierw fakty, potem wniosek"],
        [`„${topic}” to tylko teoria`, "Przykłady są też wokół nas"],
      ],
    };
  }
  if (/(sprawdz|pytani|quiz)/.test(p)) {
    const options = ["Częsty błąd uczniów", "Pojęcie z innego działu"];
    const answer = variant % 3;
    options.splice(answer, 0, `Definicja pojęcia „${topic}”`);
    return { layout: "pytanie", question: `Które zdanie najlepiej opisuje „${topic}”?`, options, answer };
  }
  return {
    layout: "punkty",
    items: [
      `Główna myśl slajdu „${item.title}” [wariant ${variant}]`,
      `Przykład związany z tematem „${topic}”`,
      "Pytanie do klasy, które sprawdza zrozumienie",
    ],
  };
}

export function mockSlideContent(input: ProposeSlideInput, variant: number): Pick<SlideDraft, "bullets" | "layout"> {
  const b = body(input, variant);
  return { bullets: writeSlide(b), ...(b.layout === "punkty" ? {} : { layout: b.layout }) };
}
