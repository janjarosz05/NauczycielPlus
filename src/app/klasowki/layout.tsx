import type { Metadata } from "next";

export const metadata: Metadata = { title: "Klasówki" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
