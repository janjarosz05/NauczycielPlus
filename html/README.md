# Nauczyciel Plus: wersja HTML

> **Wersja demonstracyjna.** Do codziennej pracy służy aplikacja Next.js (strona z prawdziwym AI na serwerze,
> kodem dostępu i limitem kosztów). Ta wersja nie dostaje nowych funkcji, a klucz OpenAI trzyma w przeglądarce,
> więc nie dawaj jej nauczycielom z własnym kluczem. Zostaje do pokazania pomysłu bez serwera.

Jeden plik, `nauczyciel-plus.html`, który nauczyciel otwiera w przeglądarce. Bez instalacji i bez serwera.
Strona sama łączy się z OpenAI kluczem, który nauczyciel wkleja w Ustawieniach. Bez klucza działa
tryb próbny (udawane AI, bez kosztów), więc całą aplikację da się obejrzeć od razu.

Zasada ta sama co w pełnej aplikacji: **AI proponuje i wykonuje, nauczyciel decyduje.** Każde zadanie,
slajd i akapit to osobna karta: Akceptuj, Edytuj, Wygeneruj ponownie (z powodem), Odrzuć, Cofnij.
Na wydruk, do pokazu i do notatki trafia tylko to, co nauczyciel przyjął.

## Co umie

- **Klasówki**: opis → plan od AI (nauczyciel zmienia typy, punkty, kolejność) → zadania karta po karcie
  → wydruk A4 (arkusz ucznia i klucz ze skalą ocen) albo PDF. Strażnik klucza sam liczy proste rachunki
  i równania liniowe i zgłasza niezgodność z kluczem. Przełącznik „Rozwiąż sam, potem porównaj” chowa klucz.
- **Prezentacje**: opis → konspekt → slajdy → pokaz w przeglądarce (strzałki, Esc) i wydruk / PDF,
  w kolorach motywu albo czarno na białym. Pierwszy jest slajd tytułowy z opisu prezentacji.
- **Wygląd materiałów** (ten sam zestaw co w aplikacji Next.js): 7 motywów prezentacji (kolory, krój
  pisma, ozdoba slajdu) i własne motywy nauczyciela z pięciu kolorów. Czytelność sprawdzają te same reguły
  kontrastu co gotowe motywy; nieczytelnego motywu nie da się zapisać, a aplikacja proponuje poprawkę
  (te same odcienie, inna jasność), którą nauczyciel przyjmuje albo nie. Arkusz klasówki ma 5 stylów
  wydruku: klasyczny, oszczędny, duży druk 16 pt, w kratkę 5 mm, z ramkami i polem na punkty.
  Wygląd na start jest w Ustawieniach; przy każdej prezentacji i klasówce można wybrać inny.
- **Research**: streszczenie wklejonego tekstu, z internetu (wyszukiwanie OpenAI, odnośniki do źródeł)
  albo z wiedzy modelu (oznaczone „do weryfikacji”). Do notatki trafiają tylko przyjęte akapity
  i źródła oznaczone jako sprawdzone. Notatkę można przenieść do nowej klasówki lub prezentacji.
- **Ustawienia**: klucz OpenAI, model, profil, skala ocen, wygląd materiałów, czytelność aplikacji
  (rozmiar tekstu, interlinia, kolory jasne / kremowe / ciemne, wyłączenie animacji), kopia zapasowa.

## Jak to jest zbudowane (od dołu)

Kod leży w kawałkach w `html/src/`, a `node html/build.mjs` skleja je w jeden plik.

1. `01-config.js`: adres API, modele i ich ceny, typy zadań, przykładowa skala ocen.
2. `02-util.js`: `h()` buduje elementy strony. Tekst od AI trafia na stronę tylko jako tekst, nigdy
   jako HTML, więc AI nie może wstrzyknąć skryptu.
3. `03-looks.js`: motywy slajdów, własne motywy (kolory wyliczane z pięciu, kontrast WCAG, propozycja
   poprawki) i style wydruku arkusza. Kolory trafiają na stronę jako zmienne CSS przez CSSOM
   (`el.style.setProperty`), bo polityka CSP blokuje atrybut `style`, a tego nie.
   `03-store.js`: zapis w `localStorage`. Klucz API osobno: domyślnie w `sessionStorage` (znika
   po zamknięciu karty), w `localStorage` tylko po zaznaczeniu „Zapamiętaj na tym urządzeniu”.
4. `04-guard.js`: strażnik klucza (parser rachunków bez `eval`) i skala ocen w punktach.
5. `05-ai.js`: OpenAI Responses API (`POST /v1/responses`) zwykłym `fetch`, odpowiedzi w ustalonym
   formacie (JSON Schema, `strict: true`), zawsze `store: false`. Research przychodzi strumieniem (SSE).
   Błędy po polsku; przy przeciążeniu najwyżej 3 próby, przy złym kluczu i braku środków bez ponawiania.
   Tu jest też tryb próbny z tymi samymi polami odpowiedzi.
6. `06-looks-ui.js`: wybór motywu i stylu arkusza (miniatury), edytor własnego motywu.
   `06-ui.js`: wspólne klocki: pola formularza, karta z decyzją, kroki, komunikaty, pasek postępu ze Stop.
7. `07-exam.js`, `08-pres.js`, `09-research.js`, `10-pages.js`: ekrany.
8. `11-main.js`: adresy (`#/klasowki/…`) i start.
9. `styles.css`: kolory w OKLCH z `light-dark()`, wydruk A4 czarno-biały.

Bezpieczeństwo: `build.mjs` wpisuje do Content-Security-Policy skróty SHA-256 skryptu i stylów.
Przeglądarka uruchomi tylko ten skrypt i połączy się tylko z `api.openai.com`.

Zasady projektowe pochodzą z researchu (raport „UI i UX aplikacji dla nauczycieli”, w plikach projektu).

## Uruchomienie i testy

```bash
npm run html       # składa html/nauczyciel-plus.html z html/src/
npm run e2e:html   # sprawdza, czy plik jest aktualny, i klika go w przeglądarce
```

Testy otwierają plik prosto z dysku i podstawiają OpenAI (Playwright `page.route`), więc nie płacą
i nie potrzebują klucza. Sprawdzają m.in. treść zapytań (`store: false`, ścisły schemat, klucz w nagłówku),
błędy 401 / 429 / brak środków, strumień researchu ze źródłami, kontrast kolorów w trzech motywach aplikacji,
czytelność 7 motywów slajdów, własny motyw z poprawką kontrastu, motyw na start i usuwanie motywu,
style wydruku arkusza (duży druk, kratka, ramki) i slajd tytułowy w pokazie.

## Klucz OpenAI: co warto wiedzieć

- Klucz trafia tylko do tej przeglądarki i do OpenAI. Nie ma go w kodzie ani w repozytorium.
- OpenAI odradza trzymanie klucza w przeglądarce, gdy aplikację udostępnia się innym z kluczem
  właściciela. Tu każdy nauczyciel używa własnego klucza, więc ryzyko ogranicza się do jego komputera.
  Dlatego aplikacja radzi osobny projekt w OpenAI z twardym limitem miesięcznym.
- Nie sprawdzone na prawdziwym koncie: czy OpenAI przyjmuje zapytania z pliku otwartego z dysku
  (`file://`). Gdyby nie, wystarczy wrzucić plik na dowolny hosting stron (https).
