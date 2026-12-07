"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";

const nav = [
  { href: "/", label: "Beranda" },
  { href: "/profil", label: "Profil" },
  { href: "/event", label: "Event" },
  { href: "/hasil", label: "Hasil" },
  { href: "/atlet", label: "Atlet" },
  { href: "/galeri", label: "Galeri" },
  { href: "/kontak", label: "Kontak" },
];

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isResult = path === "/hasil" || /^\/event\/[^/]+\/hasil/.test(path);
  const active = (href: string) =>
    href === "/" ? path === "/" : href === "/hasil" ? isResult : href === "/event" ? path.startsWith(href) && !isResult : path.startsWith(href);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" onClick={() => setOpen(false)}>
          <Logo light />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${
                active(n.href) ? "bg-white/12 text-white" : "text-white/70 hover:text-white"
              }`}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/cek" className="btn-primary ml-2 py-2">
            Cek Pendaftaran
          </Link>
        </nav>
        <button
          className="rounded-lg p-2 text-white lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Menu"
          aria-expanded={open}
        >
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <nav className="border-t border-white/10 px-5 pb-4 lg:hidden">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                active(n.href) ? "bg-white/10 text-white" : "text-white/75"
              }`}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/cek" onClick={() => setOpen(false)} className="btn-primary mt-2 w-full">
            Cek Pendaftaran
          </Link>
        </nav>
      )}
    </header>
  );
}
