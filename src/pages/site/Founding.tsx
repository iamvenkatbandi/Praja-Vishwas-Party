import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { ClosedPanel, Container, Icon, PageHero } from "@/components/site/ui";
import { useSiteLayout } from "@/lib/site-layout";
import MemberForm from "@/components/forms/MemberForm";

const icons = ["pen", "download", "doc", "send"];

export default function Founding() {
  const { lang, t } = usePage();
  const fm = t.founding;
  const { ready, foundingOpen } = useSiteLayout();
  return (
    <>
      <SiteMeta title={t.founding.kicker} description={t.founding.lead} />
      <PageHero kicker={fm.kicker} title={fm.title} lead={fm.lead} />
      <Container className="py-20">
        <h2 className="font-display text-4xl font-semibold tracking-tight">{fm.stepsTitle}</h2>
        <ol className="mt-10 grid md:grid-cols-4 gap-5">
          {fm.steps.map((s, i) => (
            <li key={s.title} className="relative rounded-3xl bg-white ring-1 ring-line p-7">
              <span className="grid place-items-center size-12 rounded-2xl bg-teal-50 text-teal-700"><Icon name={icons[i]} /></span>
              <span className="absolute top-7 right-7 font-display text-gold-500 font-semibold">0{i + 1}</span>
              <h3 className="font-display mt-6 text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-muted leading-relaxed">{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-20 grid lg:grid-cols-[0.8fr_1.2fr] gap-12 items-start">
          <div className="rounded-[32px] bg-gold-50 ring-1 ring-gold-100 p-8 lg:sticky lg:top-28">
            <h2 className="font-display text-2xl font-semibold">{fm.eligibilityTitle}</h2>
            <ul className="mt-6 space-y-4">
              {fm.eligibility.map((e) => (
                <li key={e} className="flex gap-3">
                  <span className="mt-0.5 grid place-items-center size-6 shrink-0 rounded-full bg-teal-700 text-white"><Icon name="check" className="size-4" /></span>
                  <span className="text-lg">{e}</span>
                </li>
              ))}
            </ul>
          </div>
          {!ready ? null : foundingOpen ? (
            <MemberForm kind="founder" lang={lang} t={{ forms: t.forms, join: t.join }} title={fm.formTitle} successTitle={fm.successTitle} successText={fm.successText} />
          ) : (
            <ClosedPanel title={fm.closedTitle} text={fm.closedText} lang={lang} join={t.home.ctaJoin} volunteer={t.home.ctaVolunteer} />
          )}
        </div>
      </Container>
    </>
  );
}
