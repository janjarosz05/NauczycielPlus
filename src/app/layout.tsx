import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Mono, Recursive } from "next/font/google";
import { AiModeBanner } from "@/components/AiModeBanner";
import { Nav } from "@/components/Nav";
import { SaveProblem } from "@/components/SaveProblem";
import { Tips } from "@/components/controls/Tips";
import { UI_PREFS_SCRIPT } from "@/components/shell/uiPrefs";
import "./globals.css";

/*
 * Kroje pisma (pobierane przy budowaniu i serwowane z aplikacji, przeglądarka nie łączy się z Google).
 * Recursive (Arrow Type): jeden krój zmienny na nagłówki i tekst. Oś CASL przełącza go z odmiany prostej
 *   (tekst) na swobodną, jak pisaną markerem na tablicy (nagłówki, globals.css). Zero bez kreski.
 * Atkinson Hyperlegible Mono: kod scen filmików (przekreślone zero jest tu zaletą: 0 ≠ O).
 */
const body = Recursive({ subsets: ["latin", "latin-ext"], axes: ["CASL"], variable: "--font-body", display: "swap" });
// Dla Atkinsona Mono nie ma gotowych miar kroju zastępczego, więc bez dopasowania (inaczej build ostrzega).
const code = Atkinson_Hyperlegible_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-code", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: { default: "PoGodzinach", template: "%s · PoGodzinach" },
  description: "AI proponuje, nauczyciel decyduje.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-ui-theme ustawia skrypt przed pierwszym malowaniem, więc serwer i przeglądarka mogą się tu różnić.
    <html lang="pl" className={`antialiased ${body.variable} ${code.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: UI_PREFS_SCRIPT }} />
      </head>
      <body>
        <Nav />
        <AiModeBanner />
        <SaveProblem />
        <main className="w-full min-w-0 flex-1">{children}</main>
        <Tips />
      </body>
    </html>
  );
}
