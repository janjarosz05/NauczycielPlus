"use client";

import { usePathname } from "next/navigation";
import { Guide } from "./Guide";

export function ActiveGuide() {
  return <Guide active={usePathname()} />;
}
