"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export default function NavLink({ href, children, badge }: { href: string; children: ReactNode; badge?: number }) {
  const path = usePathname();
  const active = href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-[14px] font-medium transition ${
        active ? "bg-white/10 text-white" : "text-teal-100/75 hover:bg-white/5 hover:text-white"
      }`}
    >
      {children}
      {!!badge && <span className="rounded-full bg-gold-500 text-teal-950 text-[11px] font-bold px-2 py-0.5">{badge}</span>}
    </Link>
  );
}
