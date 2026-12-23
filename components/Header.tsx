"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";
import { nav } from "@/lib/config";

export default function Header() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const desktop = window.matchMedia("(min-width: 768px)");
    const onResize = () => desktop.matches && setOpen(false);
    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[.07] bg-ink/75 backdrop-blur-xl">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <a href="#top" aria-label="Drop, back to top" className="rounded-lg"><Logo size={32} /></a>
        <nav aria-label="Main" className="hidden gap-8 text-sm text-mist md:flex">
          {nav.map((n) => <a key={n.href} href={n.href} className="py-2 transition-colors hover:text-frost">{n.label}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <a href="#downloads" className="btn btn-primary !min-h-9 !px-4 !py-1.5 text-sm">Download</a>
          <button
            ref={toggle}
            type="button"
            className="grid size-10 cursor-pointer place-items-center rounded-full md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>
      <nav id="mobile-nav" aria-label="Mobile" hidden={!open} className="border-t border-white/[.07] bg-ink md:hidden">
        <ul className="shell py-2">
          {nav.map((n) => (
            <li key={n.href}>
              <a href={n.href} onClick={() => setOpen(false)} className="block py-3.5 text-lg">{n.label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
