import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nauczyciel Plus",
  description: "AI proponuje, nauczyciel decyduje.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Nav />
        <main className="w-full flex-1 px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
