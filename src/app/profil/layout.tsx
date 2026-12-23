import type { Metadata } from "next";

export const metadata: Metadata = { title: "Mój profil" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
