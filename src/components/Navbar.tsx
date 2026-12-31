"use client";

import Link from "next/link";
import { useState } from "react";
import CareHeartIcon from "./CareHeartIcon";

const NAV_ITEMS = [
  { key: "home", label: "Home", href: "/" },
  { key: "about", label: "About Us", href: "/about" },
  { key: "services", label: "Services", href: "/services" },
  { key: "team", label: "Team", href: "/team" },
  { key: "blog", label: "Blog", href: "/blog" },
  { key: "portal", label: "Client Portal", href: "/portal" },
] as const;

export type NavKey = (typeof NAV_ITEMS)[number]["key"] | "contact";

interface NavbarProps {
  active?: NavKey | null;
}

const BrandLogo = () => (
  <div className="flex items-center gap-2.5 select-none">
    <svg viewBox="0 0 44 48" className="w-9 h-10 shrink-0" fill="none">
      <circle cx="15" cy="11" r="4.5" fill="#1E5245" />
      <path
        d="M5 17C8 24 14 27 22 25C25 24 28 21 30 18C27 25 20 29 13 28C8 27 5 22 5 17Z"
        fill="#1E5245"
      />
      <path
        d="M32 14C26 21 20 31 18 44H24C25 33 29 23 35 16L32 14Z"
        fill="#9DBBAE"
      />
    </svg>
    <div className="flex flex-col leading-none">
      <span className="font-serif text-[26px] tracking-tight text-brand-dark font-normal">
        SIC
      </span>
      <span className="text-[9px] uppercase tracking-[0.14em] text-brand-muted mt-0.5 leading-[1.2]">
        Sydney Care
        <br />
        Services
      </span>
    </div>
  </div>
);

export default function Navbar({ active = "home" }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = () => setIsOpen(false);

  return (
    <header className="w-full bg-white border-b border-black/[0.04]">
      <div className="mx-auto flex h-20 max-w-[1240px] items-center justify-between px-6 md:px-12">
        <Link href="/" aria-label="Home">
          <BrandLogo />
        </Link>

        <nav className="hidden items-center gap-8 text-[14px] font-medium lg:flex xl:gap-9 xl:text-[14.5px]">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={
                item.key === active
                  ? "text-brand-muted"
                  : "text-brand-dark transition-opacity hover:opacity-80"
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/contact"
            className="hidden items-center gap-2.5 rounded-lg bg-brand-dark py-2 pr-2.5 pl-4 text-[13.5px] font-medium text-white transition-colors hover:bg-brand-darkHover md:inline-flex"
          >
            <span>Contact Us</span>
            <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-brand-dark">
              <CareHeartIcon className="w-3 h-3" />
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            aria-label={isOpen ? "Close menu" : "Open menu"}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-brand-dark transition-colors hover:bg-brand-dark/5 md:hidden"
          >
            {isOpen ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="h-6 w-6"
              >
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="h-6 w-6"
              >
                <path d="M4 7h16" />
                <path d="M4 12h16" />
                <path d="M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <nav
          id="mobile-menu"
          className="border-t border-black/[0.04] bg-white px-6 pb-5 pt-2 md:hidden"
        >
          <ul className="flex flex-col">
            {NAV_ITEMS.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  onClick={closeMenu}
                  className={
                    item.key === active
                      ? "block rounded-lg px-3 py-3 text-[15px] font-medium text-brand-muted"
                      : "block rounded-lg px-3 py-3 text-[15px] font-medium text-brand-dark transition-colors hover:bg-brand-dark/5"
                  }
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/contact"
                onClick={closeMenu}
                className="mt-2 flex items-center justify-between rounded-lg bg-brand-dark px-4 py-3 text-[14px] font-medium text-white transition-colors hover:bg-brand-darkHover"
              >
                <span>Contact Us</span>
                <span className="flex h-5 w-5 items-center justify-center rounded bg-white text-brand-dark">
                  <CareHeartIcon className="w-3 h-3" />
                </span>
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
