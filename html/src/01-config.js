"use strict";
// Konfiguracja w jednym miejscu: adres API, modele i ceny, limity.
// Ceny z cennika OpenAI (grudzień 2026), w USD za milion tokenów. Służą tylko do pokazania
// nauczycielowi szacunku kosztów; dokładny rachunek jest w panelu OpenAI.

const CONFIG = {
  endpoint: "https://api.openai.com/v1",
  models: [
    {
      id: "gpt-6-luna",
      label: "Oszczędny",
      hint: "Najtańszy. Wystarcza do szkiców zadań i slajdów.",
      inUSD: 0.1,
      outUSD: 0.5,
      effort: "low",
    },
    {
      id: "gpt-6.1-terra",
      label: "Wyższa jakość",
      hint: "Około 10 razy droższy, staranniejszy w trudniejszych tematach.",
      inUSD: 1,
      outUSD: 5,
      effort: "medium",
    },
  ],
  defaultModel: "gpt-6-luna",
  /** Limit odpowiedzi. Tokeny „myślenia” modelu też się w nim mieszczą (rada OpenAI: na start 25 000). */
  maxOutputTokens: 25000,
  /** Wyszukiwanie w internecie: 10 USD za 1000 wyszukiwań, plus tokeny znalezionych treści. */
  webSearchUSD: 0.01,
  /** Ile razy próbować przy przeciążeniu lub zbyt wielu zapytaniach. */
  attempts: 3,
  retryBaseMs: 1000,
  /** Ile zadań lub slajdów pisze AI naraz. */
  concurrency: 3,
  maxSourceChars: 30000,
  storageKey: "np.html.v1",
  keyStorageKey: "np.html.key",
  version: "HTML 0.2",
};

const TASK_TYPES = {
  zamkniete: { label: "Zamknięte (ABCD)", short: "zamknięte", points: 1 },
  "prawda-falsz": { label: "Prawda / fałsz", short: "prawda/fałsz", points: 1 },
  uzupelnianie: { label: "Uzupełnianie luk", short: "luki", points: 1 },
  otwarte: { label: "Otwarte", short: "otwarte", points: 3 },
  obliczeniowe: { label: "Obliczeniowe", short: "obliczeniowe", points: 2 },
};

const DIFFICULTIES = {
  latwa: "Łatwa",
  mieszana: "Mieszana",
  trudna: "Trudna",
};

const STYLES = {
  zwiezly: "Zwięzły",
  przystepny: "Przystępny, z przykładami",
  akademicki: "Akademicki, precyzyjny",
};

/** Gotowe powody do „Wygeneruj ponownie”. Idą do AI razem z własnym opisem nauczyciela. */
const REGEN_REASONS = [
  "za łatwe",
  "za trudne",
  "błąd merytoryczny",
  "niezgodne z podstawą programową",
  "niejasne polecenie",
  "inny typ zadania",
];

/** Przykładowa skala ocen. Każda szkoła ma własną w statucie, więc nauczyciel zmienia ją w Ustawieniach. */
const DEFAULT_GRADE_SCALE = [
  { label: "niedostateczny (1)", from: 0 },
  { label: "dopuszczający (2)", from: 30 },
  { label: "dostateczny (3)", from: 50 },
  { label: "dobry (4)", from: 75 },
  { label: "bardzo dobry (5)", from: 90 },
  { label: "celujący (6)", from: 100 },
];
