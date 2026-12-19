import Link from "@/components/Link";
import { useParams } from "react-router";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { ClosedPanel, Container, Kicker } from "@/components/site/ui";
import { useSiteLayout } from "@/lib/site-layout";
import ApplicationForm from "@/components/forms/ApplicationForm";
import NotFound from "./NotFound";

export default function Role() {
  const { lang, t } = usePage();
  const { role } = useParams();
  const { ready, openRoles } = useSiteLayout();
  const r = t.roles.find((x) => x.slug === role);
  if (!r || ("held" in r && r.held)) return <NotFound />;
  const open = openRoles.includes(r.slug);
  return (
    <section className="relative">
      <SiteMeta title={r.title} />
      <div aria-hidden className="absolute inset-x-0 top-0 h-[380px] bg-teal-900"><div className="absolute inset-0 rays" /></div>
      <Container className="relative grid lg:grid-cols-[0.85fr_1.15fr] gap-12 pt-14 pb-24">
        <div className="text-white">
          <Link href={`/${lang}/core-team`} className="text-teal-100/80 hover:text-white">← {t.coreTeam.kicker}</Link>
          <div className="mt-8"><Kicker light>{ready && !open ? t.coreTeam.chosen : t.coreTeam.open}</Kicker></div>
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
        {!ready ? null : open ? (
          <ApplicationForm role={r.slug} roleTitle={r.title} lang={lang} t={{ forms: t.forms, apply: t.apply, coreTeam: t.coreTeam }} />
        ) : (
          <div className="lg:pt-24">
            <ClosedPanel title={t.coreTeam.closedTitle} text={t.coreTeam.closedText} lang={lang} join={t.home.ctaJoin} volunteer={t.home.ctaVolunteer} />
          </div>
        )}
      </Container>
    </section>
  );
}
