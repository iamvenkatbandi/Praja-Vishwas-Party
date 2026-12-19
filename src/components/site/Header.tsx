import Link from "@/components/Link";
import Image from "@/components/Image";
import type { Dict } from "@/content/en";
import type { Locale } from "@/lib/locales";
import LanguageSwitch from "./LanguageSwitch";
import MobileMenu from "./MobileMenu";

export default function Header({ lang, t, notice, coreTeamOpen }: { lang: Locale; t: Dict; notice?: string; coreTeamOpen?: boolean }) {
  const links = [
    { href: `/${lang}/about`, label: t.nav.about },
    { href: `/${lang}/ideas`, label: t.nav.ideas },
    // Shown only while at least one core team role takes applications.
    ...(coreTeamOpen ? [{ href: `/${lang}/core-team`, label: t.nav.coreTeam }] : []),
    { href: `/${lang}/news`, label: t.nav.news },
    { href: `/${lang}/events`, label: t.nav.events },
    { href: `/${lang}/grievance`, label: t.nav.grievance },
  ];
  return (
    <>
      <div className="bg-teal-950 text-teal-100 text-[13px]">
        <div className="mx-auto max-w-7xl px-5 py-2 flex items-center justify-between gap-4">
          <p className="flex items-center gap-2 text-[12px] sm:text-[13px] leading-snug">
            <span aria-hidden className="inline-block size-1.5 rounded-full bg-gold-400" />
            {notice || t.brand.notice}
          </p>
          <LanguageSwitch lang={lang} label={t.nav.language} />
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-5 h-[72px] flex items-center justify-between gap-6">
          <Link href={`/${lang}`} className="flex items-center gap-3 shrink-0" aria-label={t.brand.name}>
            <Image src="/brand/mark.png" alt="" width={44} height={44} className="rounded-xl shadow-sm ring-1 ring-black/5" priority />
            <span className="flex flex-col leading-tight">
              <span className="font-display text-[19px] font-semibold tracking-tight text-ink">{t.brand.name}</span>
              <span className="text-[12px] text-teal-700 font-medium">{t.brand.altName}</span>
            </span>
          </Link>
          <nav aria-label="Main" className="hidden lg:flex items-center gap-7 text-[15px] font-medium text-ink/80">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-teal-700 transition-colors">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="hidden lg:flex items-center gap-3">
            <Link href={`/${lang}/volunteer`} className="px-4 py-2.5 rounded-full text-[15px] font-semibold text-teal-700 ring-1 ring-teal-600/30 hover:bg-teal-50 transition">
              {t.nav.volunteer}
            </Link>
            <Link href={`/${lang}/join`} className="px-5 py-2.5 rounded-full text-[15px] font-semibold bg-gold-500 text-teal-950 shadow-[0_6px_20px_-6px_rgba(232,168,36,0.7)] hover:bg-gold-400 transition">
              {t.nav.join}
            </Link>
          </div>
          <MobileMenu
            lang={lang}
            links={[...links, { href: `/${lang}/transparency`, label: t.nav.transparency }, { href: `/${lang}/contact`, label: t.nav.contact }]}
            labels={{ menu: t.nav.menu, close: t.nav.close, join: t.nav.join, volunteer: t.nav.volunteer }}
          />
        </div>
      </header>
    </>
  );
}
