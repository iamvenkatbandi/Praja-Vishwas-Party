"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localeNames, locales, type Locale } from "@/lib/locales";

export default function LanguageSwitch({ lang, label }: { lang: Locale; label: string }) {
  const pathname = usePathname() || `/${lang}`;
  const rest = pathname.replace(/^\/(te|en)(?=\/|$)/, "");
  return (
    <nav aria-label={label} className="flex items-center gap-1">
      {locales.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}`}
          lang={l}
          hrefLang={l}
          aria-current={l === lang ? "true" : undefined}
          onClick={() => {
            document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`;
          }}
          className={`px-2.5 py-1 rounded-full transition ${l === lang ? "bg-white/15 text-white font-semibold" : "text-teal-100/80 hover:text-white"}`}
        >
          {localeNames[l]}
        </Link>
      ))}
      <span className="hidden sm:inline px-2.5 py-1 text-teal-100/40" title="Coming soon" lang="hi">हिन्दी</span>
    </nav>
  );
}
