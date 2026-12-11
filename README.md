# Nauczyciel Plus

Aplikacja dla nauczycieli: klasówki i prezentacje przygotowywane razem z AI.
Zasada: **AI proponuje i wykonuje, nauczyciel decyduje.** Każda propozycja
(zadanie, slajd) czeka na akceptację, poprawkę albo odrzucenie.

## Uruchomienie

```bash
npm install
npm run dev
```

Potem otwórz http://localhost:3000.

## Jak to jest zbudowane (od dołu)

- `src/lib/types.ts`: typy. `Proposal<T>` to propozycja AI plus decyzja nauczyciela.
- `src/lib/ai/provider.ts`: kontrakt `AIProvider`. Ma tylko metody „zaproponuj”, nic nie zatwierdza.
- `src/lib/ai/mock.ts`: udawane AI, działa bez klucza API.
- `src/lib/ai/index.ts`: jedno miejsce wyboru dostawcy (tu wepniemy prawdziwy model).
- `src/lib/store.ts`, `src/lib/profile.ts`: profil nauczyciela w localStorage przeglądarki.
- `src/components/ProposalCard.tsx`: karta przeglądu: akceptuj / edytuj / odrzuć z powodem.
- `src/app/*`: strony (start, profil, klasówki, prezentacje).

## Plan

1. Szkielet, profil nauczyciela, udawane AI, przegląd propozycji ← **tu jesteśmy**
2. Generator klasówek z eksportem PDF/DOCX i kluczem odpowiedzi
3. Generator prezentacji: konspekt → zatwierdzenie → slajdy → eksport PPTX
4. Podłączenie prawdziwego modelu AI
