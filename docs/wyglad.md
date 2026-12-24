# Wygląd i obsługa: „biurko po godzinach”

Aplikacja wygląda jak biurko, na którym leży to, co powstaje: kartka klasówki, slajd, scena filmiku.
Nauczyciel ma się jej nauczyć raz, na jednym materiale, i umieć obsłużyć wszystkie.

## Pięć zasad

1. **Materiał jest ekranem.** Po prawej, na blacie, leży kartka albo slajd w takiej postaci, w jakiej wyjdzie. Klika się wprost w niego.
2. **Jedna decyzja naraz.** Propozycja AI, o której trzeba zdecydować, jest otwarta i ma żółty pasek „Twój ruch”. Reszta czeka zwinięta.
3. **Trzy kroki, zawsze te same.** Temat, potem decyzje (Zadania, Slajdy, Sceny), potem plik (Wydruk albo Pobranie).
   Zaglądanie do innego kroku nigdy niczego nie zmienia.
4. **Żółty znaczy „teraz Ty”.** Najwyżej jeden żółty przycisk na ekranie. Żółtym nie ozdabiamy (jedyny wyjątek to znak, niżej).
5. **Mało słów.** Jeden nagłówek, najwyżej jedno zdanie wyjaśnienia. Wyjaśnienia długie albo rzadko potrzebne siedzą w zwijanej sekcji.

AI proponuje, nauczyciel decyduje: Akceptuj, Popraw i Odrzuć są zawsze tej samej wielkości i koloru.

## Słowa

- Propozycję się **akceptuje**, poprawia albo odrzuca. Piszemy „zaakceptowane”, nie „przyjęte”.
- To, co robi program bez AI (klucz, grupa B, sprawdzanie), robi **aplikacja**, nie „logika” ani „silnik”.
- Zadanie **zdejmuje się z kartki**, a materiał usuwa. Zdjęte zadanie wraca przez „Cofnij” albo z listy pod zadaniami.
- Gdy wszystko ma decyzję, panel mówi, co dalej: „Dalej: wydruk →”, „Dalej: pobranie →”.

## Powierzchnie i kolory

| Powierzchnia | Klasa | Co tam jest |
| --- | --- | --- |
| Blat | tło strony, kolor z `data-area` | materiał, tytuły, taśma slajdów |
| Panel | `.panel`, `.move`, `.fold`, `.input`, `.btn` | czytanie, wpisywanie, decyzje |
| Kartka | `.paper bg-card`, arkusz klasówki | to, co wyjdzie z drukarki |

`data-area` ustawia kolor blatu: `exam` granat, `presentation` śliwka, `video` morski, brak = grafit (start, profil).

Klasy `text-foreground`, `text-muted`, `border-border`, `bg-background`, `text-accent`, `text-ok`, `text-warn`, `text-danger`
biorą kolor powierzchni, na której leżą. Nie wpisujemy kolorów szesnastkowych w komponentach (wyjątek: miniatury i arkusz, które
pokazują wydruk). Wtedy wszystko działa w trzech wyglądach: ciemne biurko (domyślny), jasne biurko, noc.

Panel z zagłębieniem w środku: `bg-background` (lekko ciemniejszy od panelu). Nie zagnieżdżamy ramek w ramkach.

## Przyciski

- `.btn-go` żółty: następny ruch nauczyciela na tym ekranie. Najwyżej jeden naraz.
- `.btn-primary` główna rzecz w panelu, gdy żółty jest już gdzie indziej.
- `.btn` wszystko inne w panelu. `.btn-desk` cichy przycisk na blacie. `.btn-icon` sam znak, zawsze z `aria-label`.

## Kontrolki

Wszystko, co przeglądarka albo system rysuje po swojemu, rysuje tu aplikacja. Dzięki temu ekran wygląda tak samo na każdym
komputerze i telefonie. Style: `src/app/styles/controls.css`, komponenty: `src/components/controls/`.

| Zamiast | Używamy |
| --- | --- |
| `<select>` | `Select` (strzałki, pierwsze litery, Enter, Esc, Tab; `hint` to krótki opis pozycji) |
| `type="number"` | `NumberField`, a z `step` także przyciski − i + |
| `type="color"` | `ColorPicker` (gotowe kolory i trzy suwaki) |
| `type="password"` luzem | `PasswordField` z „Pokaż” |
| `title="…"` | `data-tip="…"`, dymek rysuje `Tips`; nazwa dla czytnika i tak jest w tekście albo w `aria-label` |
| `required` | komunikat pod polem: `.field-error` i `aria-invalid`, fokus wraca do pola |

- Checkbox i radio zostają prawdziwymi `<input>`, zmienia się tylko rysunek: zaznaczone ma znak pióra. `.check` to wiersz
  z podpisem, `.choice` kafelek do kliknięcia, `.letter` litera A B C D zamiast kółka.
- Listy i panele kładziemy przez `useFloating`: leżą nad wszystkim i mieszczą się w oknie (`src/lib/place.ts`).
- Nieaktywny `.btn-go` jest zgaszony. Zapala się na żółto dopiero wtedy, gdy można kliknąć.
- ESLint nie przepuści systemowej listy, wyboru koloru, pola liczbowego, `title` ani `required`.

## Znak

Lampka na biurku, która zamiast żarówki ma zegar na 16:00, i nazwa w jej świetle (`components/shell/Logo.tsx`,
`styles/logo.css`). To jedyny żółty, który nie znaczy „Twój ruch”: lampka jest źródłem tego koloru. Lampka zapala się raz po
wejściu na stronę, a po najechaniu kiwa głową. Na jasnym biurku litery są ciemne, bo w dzień światła lampki nie widać.
Ikona karty (`app/icon.svg`, `favicon.ico`) to sama głowa lampki, a ikona na telefon (`apple-icon.png`) cały znak.

## Pismo

Recursive. Nagłówki w odmianie swobodnej (h1–h3 albo `font-display`), tekst w prostej. Treść 16 px, dopiski najmniej 14 px,
najmniejszy napis 13 px. Bez wersalików i bez kursywy w tekście do czytania (dysleksja).

## Wspólne części

- `components/bench/Workbench.tsx` układ: pasek z tytułem, panel z krokami, blat; na telefonie przełącza panel i blat.
- `components/bench/Move.tsx` „Twój ruch”: propozycja i trzy decyzje.
- `components/bench/Strip.tsx` taśma slajdów albo scen.
- `components/bench/useFormFocus.ts`, `useKeepFocus.ts`, `focus.ts` fokus klawiatury, gdy przycisk znika po kliknięciu.
- `components/Fold.tsx` zwijana sekcja na rzadsze ustawienia.
- `.row` wiersz listy w panelu, `.empty` puste miejsce, `.seg` przełącznik widoku na blacie, `.menu` wysuwane menu.

## Dostępność

Kontrast tekstu co najmniej 4,5:1, obramowań pól 3:1. Cele dotyku co najmniej 44 px. Wszystko działa z klawiatury, także to,
co można przeciągać. Gdy przycisk znika po kliknięciu, fokus przechodzi na to, co pojawiło się na jego miejscu, a nie na początek
strony. Obwódka fokusu (`--focus`) bierze kolor z powierzchni pod przyciskiem. Karta przeglądarki nazywa się tak jak materiał. Kolor nigdy nie jest jedyną informacją. Animacje wyłącza `prefers-reduced-motion`.
