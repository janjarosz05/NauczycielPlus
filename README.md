# PoGodzinach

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
   i `mockVideo.ts` to udawane AI (bez klucza API), `src/lib/ai/index.ts` wybiera dostawcę:
   prawdziwe AI, gdy serwer je ma i kod dostępu się zgadza (`status.ts`), inaczej udawane.
   `remote.ts` wysyła prośby do trasy `src/app/api/ai/route.ts`; serwer (`src/lib/ai/server/`)
   sprawdza kod i limity, buduje polecenie (`prompts.ts`), woła OpenAI (`openai.ts`) i sprawdza wynik.
   Klasówka z tekstu lekcji: `src/lib/exams/material.ts` dzieli wklejony tekst na fragmenty,
   przy każdym zadaniu wskazuje fragment („skąd”), sprawdza cytat, na który powołuje się AI,
   wyłapuje daty i nazwy spoza tekstu i liczy, które fragmenty mają już zadania.
   Zadania klasówki: `src/lib/exams/draft.ts` pilnuje, żeby klucz wskazywał tę samą odpowiedź w formularzu
   i na kartce (puste pola, zmiana kolejności), `guard.ts` sprawdza rachunki i powtórzenia,
   a `variant.ts` układa grupę B.
3. `src/lib/exams/ops.ts`, `src/lib/presentations/ops.ts`, `src/lib/videos/ops.ts`: czyste funkcje
   decyzji nauczyciela (akceptuj, popraw, odrzuć, przywróć, zmień kolejność, zatwierdź konspekt
   albo scenariusz). Wywołuje je tylko interfejs, nigdy AI.
4. `src/lib/store.ts`, `src/lib/collection.ts`: zapis w localStorage przeglądarki
   (profil, klasówki, prezentacje, filmiki).
5. `src/lib/export/`: jeden model dokumentu, z którego powstają pliki.
   `sheet.ts` → `pdf.ts` (pdfmake) i `docx.ts` (docx): arkusz dla ucznia i klucz odpowiedzi.
   `deck.ts` → `pptx.ts` (pptxgenjs): prezentacja z notatkami dla nauczyciela.
   `preview.ts` liczy podział tej samej klasówki na strony, więc kartka na ekranie kończy się tam, gdzie kartka z drukarki.
   Do plików trafia tylko to, o czym zdecydował nauczyciel.
   Układy slajdów (`src/lib/presentations/`): oprócz punktów slajd może być osią czasu, schematem
   przyczyna → skutek, porównaniem, cytatem ze źródła albo pytaniem do klasy. Treść to nadal zwykłe linie
   tekstu: `layouts.ts` je czyta i zapisuje, `shapes.ts` liczy z nich kształty w calach. Z tych samych
   kształtów powstaje podgląd i plik PPTX (zwykłe kształty PowerPointa, które można poprawiać),
   a `check.ts` sprawdza to, co da się policzyć: kolejność dat, klucz pytania, czy tekst się mieści.
   Edytor slajdu na cały ekran (`components/slides/studio/`): kliknięcie w element zaznacza go i pokazuje
   jego opcje. Wygląd elementu (`looks`) i własne ramki, teksty i strzałki (`extras`) zmienia `parts.ts`,
   a `drawSlide` w `shapes.ts` liczy z nich ten sam slajd dla podglądu, edytora i pliku PPTX.
6. `src/lib/animation/`: filmiki animowane kodem, warstwa po warstwie:
   - `expr.ts`: bezpieczny kalkulator wzorów (`2x + 1`, `x² − 4`, `sin(x)`), bez `eval`.
   - `scene.ts`: 7 rodzajów scen (plansza, punkty, kroki, wykres, schemat, oś czasu, pytanie).
   - `code.ts`: język scen. Scena zapisana jako krótki kod (`rodzaj: wykres`, `funkcja: 2x + 1`…).
     Parser sprawdza każdą linię i zwraca błędy po polsku z numerem linii.
   - `render.ts`: silnik. Czysta funkcja (scena, chwila t) → lista kształtów. Bez przeglądarki,
     więc da się go testować.
   - `styles.ts`: 5 stylów filmiku (spokojny, zeszyt, kronika, kino, dynamiczny): sposób wejścia, tło,
     ramki, nagłówki i przejście między scenami. Styl nie zmienia treści, położenia ani czasu czytania,
     czego pilnują testy w `invariants.test.ts`.
   - `paint.ts`: rysuje kształty na płótnie (canvas). To samo daje podgląd i plik wideo.
   - `encode.ts`: zapis do MP4 (H.264) albo WebM klatka po klatce, w przeglądarce
     (WebCodecs + mediabunny), bez serwera.
   - `src/lib/videos/fromPresentation.ts`: filmik z gotowej prezentacji, bez AI i bez pisania kodu.
     Zatwierdzone slajdy zamienia na sceny; te, w których trzeba coś sprawdzić, czekają na decyzję.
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
8. `src/components/`: interfejs. Wspólny układ dla wszystkich materiałów jest w `bench/`: `Workbench` (panel z trzema
   krokami i blat, na którym leży materiał), `Move` („Twój ruch”: akceptuj, popraw, odrzuć) i `Strip` (taśma slajdów
   albo scen). Reszta według materiału: `exam/` i `tasks/`, `slides/`, `video/`, `looks/` (motywy i styl wydruku),
   `materials/` i `start/` (biurko i listy), `profile/`, `shell/` (menu i wygląd aplikacji).
   Zasady wyglądu, kolorów i słów: [docs/wyglad.md](docs/wyglad.md).
9. `src/app/*`: strony. `/` to biurko: jedno zdanie, od którego zaczyna się nowy materiał, i to, co już na nim leży.
   `/klasowki/[id]`: Temat, Zadania, Wydruk. `/prezentacje/[id]`: Temat, Slajdy, Pobranie.
   `/filmiki/[id]`: Temat, Sceny, Pobranie. Style leżą w `src/app/globals.css` (kolory i przyciski) i `src/app/styles/`.

## Prawdziwe AI (OpenAI) na serwerze

Klucz OpenAI zna tylko serwer. Przeglądarka nauczyciela wysyła prośbę do `/api/ai` razem z kodem
dostępu wpisanym w Profilu (albo w powitaniu przy pierwszym wejściu), a serwer dopiero wtedy woła OpenAI.
Bez tych ustawień na serwerze aplikacja działa w trybie próbnym (szablony zamiast AI, karta mówi
„Szablon z trybu próbnego”), a Profil mówi, czego brakuje. Gdy serwer ma AI, a przeglądarce brakuje kodu
albo połączenia, prośba do AI kończy się komunikatem: szablon nigdy nie trafia między prawdziwe propozycje.

Zmienne środowiskowe (na Vercelu: Settings → Environment Variables, potem **Redeploy**, bo zmiany
działają dopiero w nowym wdrożeniu):

| Zmienna | Wymagana | Co robi |
| --- | --- | --- |
| `OPENAI_API_KEY` | tak | Klucz OpenAI. Działa też nazwa `openai_api_key` albo `OPEN_AI_KEY`. |
| `NP_ACCESS_CODE` | tak | Kod dostępu, który wpisują nauczyciele w Profilu. Bez niego AI jest wyłączone, żeby obcy nie wydawali Twoich pieniędzy. |
| `NP_DAILY_LIMIT_USD` | nie | Dzienny limit wydatków w USD (domyślnie 2). Zeruje się o północy czasu polskiego. |
| `OPENAI_MODEL` | nie | Model (domyślnie `gpt-6-luna`; lepszy i droższy: `gpt-6.1-terra`). |
| `OPENAI_EFFORT` | nie | Wysiłek rozumowania (domyślnie `low`; `none` wyłącza to ustawienie). |
| `NP_RATE_PER_MINUTE` | nie | Ile zapytań na minutę z jednego adresu (domyślnie 60). |

Uczciwie o limitach: dzienny limit i limit zapytań liczy każda instancja serwera osobno, w pamięci.
To hamulec na zwykły dzień, nie twardy sufit. Twardy sufit ustaw w panelu OpenAI: miesięczny limit
klucza (API keys → edycja klucza → Monthly spend limit → Set hard limit) albo projektu
(Project settings → Limits → Spend). Po jego przekroczeniu nauczyciel widzi komunikat po polsku.

## Wersja HTML (jeden plik)

`html/nauczyciel-plus.html` to osobna, lżejsza wersja: jeden plik otwierany w przeglądarce, który sam
łączy się z OpenAI kluczem nauczyciela (albo działa w trybie próbnym bez klucza). Klasówki, prezentacje
i research z tą samą zasadą decyzji nauczyciela. Opis i budowa: [html/README.md](html/README.md).

**To wersja demonstracyjna, nie do codziennej pracy.** Główna aplikacja to strona Next.js powyżej.
Wersja HTML nie dostaje nowych funkcji (nie ma np. klasówki z tekstu lekcji ani wersji dostosowanej),
a klucz OpenAI trzyma w przeglądarce, więc nie dawaj jej nauczycielom z własnym kluczem.
Zostaje do pokazania pomysłu bez serwera.

## Plan

1. Szkielet, profil nauczyciela, udawane AI, przegląd propozycji ✓
2. Generator klasówek z eksportem PDF/DOCX i kluczem odpowiedzi ✓
3. Generator prezentacji: konspekt → zatwierdzenie → slajdy → eksport PPTX ✓
4. Podłączenie prawdziwego modelu AI: OpenAI przez serwer, kod dostępu, limity ✓ (do sprawdzenia na prawdziwych tematach)

Dodatkowo (poza planem, na prośbę): filmiki animowane kodem, scenariusz → sceny → MP4 ✓.
Na razie schowane: nauczyciel włącza je w Profilu („Filmiki”), a kto ma już filmik, widzi je zawsze.

Teraz: pierwsi nauczyciele, czyli prawdziwe AI na prawdziwych tematach i drobne poprawki po audycie. ← **tu jesteśmy**
