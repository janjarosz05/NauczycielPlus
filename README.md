# Nauczyciel Plus

Aplikacja dla nauczycieli: klasówki i prezentacje przygotowywane razem z AI.
Zasada: **AI proponuje i wykonuje, nauczyciel decyduje.** Każda propozycja
(zadanie, slajd) czeka na akceptację, poprawkę albo odrzucenie.

## Uruchomienie

```bash
npm install
npm run dev     # aplikacja na http://localhost:3000
npm test        # testy logiki i eksportu
```

## Jak to jest zbudowane (od dołu)

1. `src/lib/types.ts`: typy. `Proposal<T>` to propozycja AI plus decyzja nauczyciela.
   `Exam` to klasówka, `Presentation` to prezentacja (konspekt i propozycje slajdów).
2. `src/lib/ai/provider.ts`: kontrakt `AIProvider`. Ma tylko metody „zaproponuj”
   (zadania, konspekt, slajd), nic nie zatwierdza. `src/lib/ai/mock.ts` to udawane AI
   (bez klucza API), `src/lib/ai/index.ts` wybiera dostawcę.
3. `src/lib/exams/ops.ts`, `src/lib/presentations/ops.ts`: czyste funkcje decyzji nauczyciela
   (akceptuj, popraw, odrzuć, przywróć, zmień kolejność, zatwierdź konspekt).
   Wywołuje je tylko interfejs, nigdy AI.
4. `src/lib/store.ts`, `src/lib/collection.ts`: zapis w localStorage przeglądarki
   (profil, klasówki, prezentacje).
5. `src/lib/export/`: jeden model dokumentu, z którego powstają pliki.
   `sheet.ts` → `pdf.ts` (pdfmake) i `docx.ts` (docx): arkusz dla ucznia i klucz odpowiedzi.
   `deck.ts` → `pptx.ts` (pptxgenjs): prezentacja z notatkami dla nauczyciela.
   Do plików trafia tylko to, o czym zdecydował nauczyciel.
6. `src/components/`: karty propozycji, formularze, podgląd slajdu, edytor konspektu.
7. `src/app/*`: strony. `/klasowki/[id]`: po lewej propozycje AI, po prawej „Twoja klasówka”.
   `/prezentacje/[id]`: najpierw konspekt do ułożenia i zatwierdzenia, potem decyzja o każdym slajdzie.

## Plan

1. Szkielet, profil nauczyciela, udawane AI, przegląd propozycji ✓
2. Generator klasówek z eksportem PDF/DOCX i kluczem odpowiedzi ✓
3. Generator prezentacji: konspekt → zatwierdzenie → slajdy → eksport PPTX ← **tu jesteśmy**
4. Podłączenie prawdziwego modelu AI
