import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageSetup } from "@/lib/page";
import { Container, Kicker } from "@/components/site/ui";
import ApplicationForm from "@/components/forms/ApplicationForm";
import en from "@/content/en";
import { locales } from "@/lib/locales";

export function generateStaticParams() {
  return locales.flatMap((lang) => en.roles.filter((r) => !("held" in r && r.held)).map((r) => ({ lang, role: r.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/core-team/[role]">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  const { role } = await params;
  const r = t.roles.find((x) => x.slug === role);
  return { title: r ? r.title : t.coreTeam.kicker };
}

export default async function Role({ params }: PageProps<"/[lang]/core-team/[role]">) {
  const { lang, t } = await pageSetup(params);
  const { role } = await params;
  const r = t.roles.find((x) => x.slug === role);
  if (!r || ("held" in r && r.held)) notFound();
  return (
    <section className="relative">
      <div aria-hidden className="absolute inset-x-0 top-0 h-[380px] bg-teal-900"><div className="absolute inset-0 rays" /></div>
      <Container className="relative grid lg:grid-cols-[0.85fr_1.15fr] gap-12 pt-14 pb-24">
        <div className="text-white">
          <Link href={`/${lang}/core-team`} className="text-teal-100/80 hover:text-white">← {t.coreTeam.kicker}</Link>
          <div className="mt-8"><Kicker light>{t.coreTeam.open}</Kicker></div>
          <h1 className="font-display mt-4 text-4xl md:text-5xl font-semibold tracking-tight">{r.title}</h1>
          <div className="mt-10 rounded-3xl bg-white text-ink ring-1 ring-line p-7 shadow-xl shadow-teal-900/5 space-y-6">
            <div>
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-teal-700">{t.coreTeam.whatTheyDo}</h2>
              <p className="mt-2 text-lg leading-relaxed">{r.what}</p>
            </div>
            <div>
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-teal-700">{t.coreTeam.whoFits}</h2>
              <p className="mt-2 text-lg leading-relaxed">{r.who}</p>
            </div>
          </div>
        </div>
        <ApplicationForm role={r.slug} roleTitle={r.title} lang={lang} t={{ forms: t.forms, apply: t.apply, coreTeam: t.coreTeam }} />
      </Container>
    </section>
  );
}
