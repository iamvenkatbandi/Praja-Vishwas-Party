import Link from "@/components/Link";
import Image from "@/components/Image";
import type { Dict } from "@/content/en";
import { skillsText } from "@/content/skills";
import { courseText } from "@/content/courses";
import { workText } from "@/content/work";
import { factText } from "@/content/factcheck";
import type { Locale } from "@/lib/locales";

export default function Footer({ lang, t, courses }: { lang: Locale; t: Dict; courses?: boolean }) {
  const col = (title: string, items: { href: string; label: string }[]) => (
    <div>
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-gold-400">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="text-teal-100/85 hover:text-white transition">
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <footer className="bg-teal-950 text-teal-100">
      <div className="h-1.5 bg-gold-500" />
      <div className="mx-auto max-w-7xl px-5 py-16 grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Image src="/brand/mark.png" alt="" width={52} height={52} className="rounded-xl" />
            <div>
              <p className="font-display text-xl text-white font-semibold">{t.brand.name}</p>
              <p className="text-sm text-teal-100/70">{t.brand.altName}</p>
            </div>
          </div>
          <p className="text-teal-100/85 max-w-sm leading-relaxed">{t.footer.tagline}</p>
          <p className="text-[13px] text-teal-100/60 max-w-sm leading-relaxed">{t.footer.legal}</p>
        </div>
        {col(t.footer.explore, [
          { href: `/${lang}/about`, label: t.nav.about },
          { href: `/${lang}/ideas`, label: t.nav.ideas },
          { href: `/${lang}/news`, label: t.nav.news },
          { href: `/${lang}/fact-check`, label: factText[lang].nav },
          { href: `/${lang}/events`, label: t.nav.events },
          { href: `/${lang}/grievance`, label: t.nav.grievance },
        ])}
        {col(t.footer.getInvolved, [
          { href: `/${lang}/join`, label: t.nav.join },
          { href: `/${lang}/volunteer`, label: t.nav.volunteer },
          { href: `/${lang}/invite`, label: t.invite.kicker },
          ...(courses ? [{ href: `/${lang}/courses`, label: courseText[lang].kicker }] : []),
          { href: `/${lang}/my-work`, label: workText[lang].kicker },
          { href: `/${lang}/photo`, label: t.photo.kicker },
          { href: `/${lang}/skills`, label: skillsText[lang].kicker },
        ])}
        {col(t.footer.legalTitle, [
          { href: `/${lang}/transparency`, label: t.nav.transparency },
          { href: `/${lang}/privacy`, label: t.footer.privacy },
          { href: `/${lang}/terms`, label: t.footer.terms },
          { href: `/${lang}/contact?topic=data`, label: t.footer.withdraw },
        ])}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-5 py-6 text-[13px] text-teal-100/60 flex flex-wrap justify-between gap-3">
          <p>© {new Date().getFullYear()} {t.footer.rights}</p>
          <Link href={`/${lang}/contact`} className="hover:text-white">{t.nav.contact}</Link>
        </div>
      </div>
    </footer>
  );
}
