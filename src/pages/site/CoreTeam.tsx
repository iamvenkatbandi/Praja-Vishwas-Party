import Link from "@/components/Link";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container, PageHero } from "@/components/site/ui";
import { useSiteLayout } from "@/lib/site-layout";

export default function CoreTeam() {
  const { lang, t } = usePage();
  const c = t.coreTeam;
  const { openRoles } = useSiteLayout();
  return (
    <>
      <SiteMeta title={t.coreTeam.kicker} description={t.coreTeam.lead} />
      <PageHero kicker={c.kicker} title={c.title} lead={openRoles.length ? c.lead : c.closedLead} />
      <Container className="py-20">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {t.roles.map((r, i) => {
            const held = "held" in r && r.held;
            const open = !held && openRoles.includes(r.slug);
            const inner = (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display text-gold-500 font-semibold">{String(i + 1).padStart(2, "0")}</span>
                  <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${open ? "bg-gold-100 text-gold-600" : "bg-teal-100 text-teal-800"}`}>
                    {held ? c.held : open ? c.open : c.chosen}
                  </span>
                </div>
                <h2 className="font-display mt-5 text-2xl font-semibold leading-snug">{r.title}</h2>
                <p className="mt-3 text-muted leading-relaxed">{r.what}</p>
                {open && <span className="mt-auto pt-6 font-semibold text-teal-700">{c.apply} →</span>}
              </>
            );
            return !open ? (
              <div key={r.slug} className="flex flex-col rounded-3xl bg-teal-50 ring-1 ring-teal-100 p-7">{inner}</div>
            ) : (
              <Link key={r.slug} href={`/${lang}/core-team/${r.slug}`} className="group flex flex-col rounded-3xl bg-white ring-1 ring-line p-7 hover:ring-teal-600/40 hover:shadow-lg hover:-translate-y-1 transition duration-300">
                {inner}
              </Link>
            );
          })}
        </div>
        <section className="mt-24 rounded-[32px] bg-teal-900 text-white p-8 md:p-14 relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 rays" />
          <div className="relative">
            <h2 className="font-display text-3xl md:text-4xl font-semibold">{c.processTitle}</h2>
            <ol className="mt-10 grid md:grid-cols-5 gap-6">
              {c.process.map((p, i) => (
                <li key={p}>
                  <span className="grid place-items-center size-10 rounded-full bg-gold-500 text-teal-950 font-display font-semibold">{i + 1}</span>
                  <p className="mt-4 text-teal-100/90 leading-relaxed">{p}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </Container>
    </>
  );
}
