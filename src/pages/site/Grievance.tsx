import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import Link from "@/components/Link";
import { Container, PageHero } from "@/components/site/ui";
import GrievanceForm, { GrievanceStatus } from "@/components/forms/GrievanceForm";

export default function Grievance() {
  const { lang, t } = usePage();
  const g = t.grievance;
  const ft = { forms: t.forms, grievance: g };
  return (
    <>
      <SiteMeta title={t.grievance.kicker} description={t.grievance.lead} />
      <PageHero kicker={g.kicker} title={g.title} lead={g.lead} />
      <Container className="py-16">
        <ol className="grid md:grid-cols-3 gap-4">
          {g.steps.map((s, i) => (
            <li key={s.title} className="rounded-3xl bg-white ring-1 ring-line p-6">
              <span className="grid place-items-center size-10 rounded-full bg-gold-500 text-teal-950 font-display text-lg font-semibold">{i + 1}</span>
              <h2 className="font-display mt-4 text-xl font-semibold">{s.title}</h2>
              <p className="mt-2 text-muted leading-relaxed">{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 grid lg:grid-cols-[1.3fr_0.7fr] gap-10 items-start">
          <GrievanceForm t={ft} lang={lang} />
          <aside className="space-y-6 lg:sticky lg:top-28">
            <GrievanceStatus t={ft} lang={lang} />
            <p className="rounded-3xl bg-gold-50 ring-1 ring-gold-100 p-6 text-[15px] leading-relaxed text-ink/80">{g.disclaimer}</p>
            <p className="px-2 text-[15px] leading-relaxed text-muted">
              {g.contactHint}{" "}
              <Link href={`/${lang}/contact`} className="font-semibold text-teal-700 underline">{t.nav.contact}</Link>
            </p>
          </aside>
        </div>
      </Container>
    </>
  );
}
