"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export default function MobileMenu({
  lang,
  links,
  labels,
}: {
  lang: string;
  links: { href: string; label: string }[];
  labels: { menu: string; close: string; join: string; volunteer: string };
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-full px-4 py-2.5 ring-1 ring-line text-[15px] font-semibold"
        aria-expanded={open}
        aria-controls="mobile-menu"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        </svg>
        {labels.menu}
      </button>
      {open && (
        <div id="mobile-menu" role="dialog" aria-modal="true" aria-label={labels.menu} className="fixed inset-0 z-50 bg-teal-950 text-white flex flex-col">
          <div className="flex justify-end p-5">
            <button type="button" onClick={() => setOpen(false)} className="rounded-full px-4 py-2.5 ring-1 ring-white/30 font-semibold">
              {labels.close}
            </button>
          </div>
          <nav className="flex flex-col px-8 gap-1 text-2xl font-display">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-3 border-b border-white/10">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto p-8 grid grid-cols-2 gap-3">
            <Link href={`/${lang}/volunteer`} onClick={() => setOpen(false)} className="text-center rounded-full py-4 ring-1 ring-white/40 font-semibold">
              {labels.volunteer}
            </Link>
            <Link href={`/${lang}/join`} onClick={() => setOpen(false)} className="text-center rounded-full py-4 bg-gold-500 text-teal-950 font-semibold">
              {labels.join}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
