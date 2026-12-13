# Nauczyciel Plus

Aplikacja dla nauczycieli: klasówki, prezentacje i krótkie filmiki przygotowywane razem z AI.
Zasada: **AI proponuje i wykonuje, nauczyciel decyduje.** Każda propozycja
(zadanie, slajd, scena filmiku) czeka na akceptację, poprawkę albo odrzucenie.

## Uruchomienie

```bash
npm install
npm run dev     # aplikacja na http://localhost:3000
npm test        # testy logiki, silnika animacji i eksportu
```

## Jak to jest zbudowane (od dołu)

1. `src/lib/types.ts`: typy. `Proposal<T>` to propozycja AI plus decyzja nauczyciela.
   `Exam` to klasówka, `Presentation` to prezentacja (konspekt i propozycje slajdów),
   `Video` to filmik (scenariusz i propozycje scen).
2. `src/lib/ai/provider.ts`: kontrakt `AIProvider`. Ma tylko metody „zaproponuj”
   (zadania, konspekt, slajd, scenariusz, scena), nic nie zatwierdza. `src/lib/ai/mock.ts`
   i `mockVideo.ts` to udawane AI (bez klucza API), `src/lib/ai/index.ts` wybiera dostawcę.
3. `src/lib/exams/ops.ts`, `src/lib/presentations/ops.ts`, `src/lib/videos/ops.ts`: czyste funkcje
   decyzji nauczyciela (akceptuj, popraw, odrzuć, przywróć, zmień kolejność, zatwierdź konspekt
   albo scenariusz). Wywołuje je tylko interfejs, nigdy AI.
4. `src/lib/store.ts`, `src/lib/collection.ts`: zapis w localStorage przeglądarki
   (profil, klasówki, prezentacje, filmiki).
5. `src/lib/export/`: jeden model dokumentu, z którego powstają pliki.
   `sheet.ts` → `pdf.ts` (pdfmake) i `docx.ts` (docx): arkusz dla ucznia i klucz odpowiedzi.
   `deck.ts` → `pptx.ts` (pptxgenjs): prezentacja z notatkami dla nauczyciela.
   Do plików trafia tylko to, o czym zdecydował nauczyciel.
6. `src/lib/animation/`: filmiki animowane kodem, warstwa po warstwie:
   - `expr.ts`: bezpieczny kalkulator wzorów (`2x + 1`, `x² − 4`, `sin(x)`), bez `eval`.
   - `scene.ts`: 7 rodzajów scen (plansza, punkty, kroki, wykres, schemat, oś czasu, pytanie).
   - `code.ts`: język scen. Scena zapisana jako krótki kod (`rodzaj: wykres`, `funkcja: 2x + 1`…).
     Parser sprawdza każdą linię i zwraca błędy po polsku z numerem linii.
   - `render.ts`: silnik. Czysta funkcja (scena, chwila t) → lista kształtów. Bez przeglądarki,
     więc da się go testować.
   - `paint.ts`: rysuje kształty na płótnie (canvas). To samo daje podgląd i plik wideo.
   - `encode.ts`: zapis do MP4 (H.264) albo WebM klatka po klatce, w przeglądarce
     (WebCodecs + mediabunny), bez serwera.
7. Wygląd materiałów. Wybiera go nauczyciel: domyślny w profilu, inny przy konkretnym materiale.
   - `src/lib/themes.ts`: 7 motywów prezentacji i filmików (kolory, krój pisma, ozdoba slajdu).
     Każdy kolor ma jedną rolę, a test sprawdza kontrast każdej pary „tekst na tle”.
     Motyw zmienia tylko wygląd: test porównuje sceny w każdym motywie kształt po kształcie.
     Własny motyw nauczyciel układa w profilu z 5 kolorów (tło, tekst, przewodni, drugi, slajd
     tytułowy), kroju i ozdoby. Resztę kolorów wylicza `deriveColors`, a czytelność sprawdzają te
     same reguły co w gotowych motywach. Gdy coś nie przechodzi, `proposeFix` proponuje te same
     odcienie w innej jasności; motyw zapisze się dopiero po poprawce. Rachunki na kolorach: `src/lib/color.ts`.
   - `src/lib/export/sheetStyle.ts`: 5 stylów wydruku klasówki (klasyczny, oszczędny, duży druk,
     w kratkę, z ramkami). Dotyczą arkusza ucznia, klucz zawsze wygląda tak samo.
8. `src/components/`: karty propozycji, formularze, podgląd slajdu, edytor konspektu,
   odtwarzacz scen, edytor kodu sceny z podglądem na żywo, edytor scenariusza,
   wybór motywu i stylu wydruku, edytor własnego motywu (`looks/`).
9. `src/app/*`: strony. `/klasowki/[id]`: po lewej propozycje AI, po prawej „Twoja klasówka”.
   `/prezentacje/[id]`: najpierw konspekt, potem decyzja o każdym slajdzie.
   `/filmiki/[id]`: najpierw scenariusz, potem decyzja o każdej scenie, na końcu zapis filmiku.

## Wersja HTML (jeden plik)

`html/nauczyciel-plus.html` to osobna, lżejsza wersja: jeden plik otwierany w przeglądarce, który sam
łączy się z OpenAI kluczem nauczyciela (albo działa w trybie próbnym bez klucza). Klasówki, prezentacje
i research z tą samą zasadą decyzji nauczyciela. Opis i budowa: [html/README.md](html/README.md).

## Plan

1. Szkielet, profil nauczyciela, udawane AI, przegląd propozycji ✓
2. Generator klasówek z eksportem PDF/DOCX i kluczem odpowiedzi ✓
3. Generator prezentacji: konspekt → zatwierdzenie → slajdy → eksport PPTX ✓
4. Podłączenie prawdziwego modelu AI

Dodatkowo (poza planem, na prośbę): filmiki animowane kodem, scenariusz → sceny → MP4 ✓ ← **tu jesteśmy**
