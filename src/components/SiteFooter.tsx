"use client";

import { usePathname } from "next/navigation";
import Footer from "./Footer";

export default function SiteFooter() {
  const pathname = usePathname();

  if (
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/portal")
  ) {
    return null;
  }

  return <Footer />;
}
