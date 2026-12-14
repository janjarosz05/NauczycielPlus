import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Brygada_1918, Signika } from "next/font/google";
import { AiModeBanner } from "@/components/AiModeBanner";
import { Nav } from "@/components/Nav";
import { UI_PREFS_SCRIPT } from "@/components/shell/uiPrefs";
import "./globals.css";

/*
 * Kroje pisma (pobierane przy budowaniu i serwowane z aplikacji, przeglądarka nie łączy się z Google).
 * Brygada 1918: polski krój z 1918 roku, odtworzony na stulecie niepodległości. Nagłówki.
 * Signika: krój Anny Giedryś do oznakowań i drogowskazów, czytelny w małych rozmiarach. Tekst.
 *   Oś GRAD pozwala odchudzić jasny tekst na ciemnej tablicy bez zmiany szerokości liter.
 * Atkinson Hyperlegible Mono: kod scen filmików (przekreślone zero jest tu zaletą: 0 ≠ O).
 */
const display = Brygada_1918({ subsets: ["latin", "latin-ext"], variable: "--font-brygada", display: "swap" });
const body = Signika({ subsets: ["latin", "latin-ext"], axes: ["GRAD"], variable: "--font-body", display: "swap" });
// Dla Atkinsona Mono nie ma gotowych miar kroju zastępczego, więc bez dopasowania (inaczej build ostrzega).
const code = Atkinson_Hyperlegible_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-code", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Nauczyciel Plus",
  description: "AI proponuje, nauczyciel decyduje.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-ui-theme i data-guide ustawia skrypt przed pierwszym malowaniem, więc serwer i przeglądarka mogą się tu różnić.
    <html lang="pl" className={`h-full antialiased ${display.variable} ${body.variable} ${code.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: UI_PREFS_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <Nav />
        <div className="shell-main flex flex-col">
          <AiModeBanner />
          <main className="w-full flex-1 px-4 py-8 sm:px-6 lg:px-10">{children}</main>
        </div>
      </body>
    </html>
  );
}
