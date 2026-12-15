import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { ButtonLink, Container, Kicker, PageHero } from "@/components/site/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.nav.about, description: t.about.lead };
}

export default async function About({ params }: PageProps<"/[lang]/about">) {
  const { lang, t } = await pageSetup(params);
  const a = t.about;
  return (
    <>
      <PageHero kicker={a.kicker} title={a.title} lead={a.lead} />
      <section className="py-24">
        <Container className="grid lg:grid-cols-[0.8fr_1.2fr] gap-14">
          <div>
            <Kicker>{a.storyTitle}</Kicker>
            <p className="font-display mt-6 text-3xl md:text-4xl font-semibold leading-tight text-teal-800 text-balance">{a.mission}</p>
          </div>
          <div className="space-y-6 text-lg leading-relaxed text-ink/85">
            {a.story.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </Container>
      </section>
      <section className="pb-24">
        <Container>
          <h2 className="font-display text-4xl font-semibold tracking-tight">{a.approachTitle}</h2>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {a.approach.map((x, i) => (
              <div key={x.title} className="rounded-3xl bg-white ring-1 ring-line p-7">
                <span className="font-display text-gold-500 text-lg font-semibold">0{i + 1}</span>
                <h3 className="font-display mt-3 text-xl font-semibold">{x.title}</h3>
                <p className="mt-2 text-muted leading-relaxed">{x.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-16 rounded-[32px] bg-teal-50 ring-1 ring-teal-100 p-8 md:p-12 grid md:grid-cols-[1fr_auto] gap-8 items-center">
            <div>
              <h2 className="font-display text-3xl font-semibold">{a.statusTitle}</h2>
              <p className="mt-3 text-lg text-ink/80 leading-relaxed max-w-3xl">{a.status}</p>
            </div>
            <ButtonLink href={`/${lang}/founding-members`} variant="teal">
              {t.home.paths.founder.cta}
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
