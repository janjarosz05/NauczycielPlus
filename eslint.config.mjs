import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Wersja HTML: kawałki jednego skryptu sklejane przez html/build.mjs. Funkcja z jednego
    // kawałka jest używana w innym, więc reguła „nieużywane” widzi tu same fałszywe alarmy.
    files: ["html/src/**/*.js"],
    languageOptions: { sourceType: "script" },
    rules: { "@typescript-eslint/no-unused-vars": "off" },
  },
  {
    // Kontrolki rysuje aplikacja, nie system (docs/wyglad.md). Reguła przypomina o tym przy pisaniu.
    files: ["src/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: 'JSXOpeningElement[name.name="select"]', message: "Użyj listy aplikacji: components/controls/Select." },
        { selector: 'JSXAttribute[name.name="type"][value.value="color"]', message: "Użyj components/controls/ColorPicker." },
        { selector: 'JSXAttribute[name.name="type"][value.value="number"]', message: "Użyj components/NumberField." },
        {
          selector: 'JSXOpeningElement[name.name=/^[a-z]/] > JSXAttribute[name.name="title"]',
          message: "Zamiast title (dymek systemu) użyj data-tip (dymek aplikacji, components/controls/Tips).",
        },
        { selector: 'JSXAttribute[name.name="required"]', message: "Zamiast dymka przeglądarki pokaż zdanie pod polem (klasa field-error)." },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
