"use client";

import { usePathname } from "next/navigation";
import { NavLinkList } from "./NavLinkList";

export function ActiveNavLinks() {
  return <NavLinkList active={usePathname()} />;
}
