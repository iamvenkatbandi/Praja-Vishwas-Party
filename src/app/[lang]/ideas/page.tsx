import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { ButtonLink, Container, Icon, PageHero } from "@/components/site/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/ideas">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.nav.ideas, description: t.home.issuesLead };
}

const icons = ["jobs", "water", "shield"];

export default async function Ideas({ params }: PageProps<"/[lang]/ideas">) {
  const { lang, t } = await pageSetup(params);
  return (
    <>
      <PageHero kicker={t.home.issuesKicker} title={t.home.issuesTitle} lead={t.home.issuesLead} />
      <Container className="py-20 space-y-10">
        {t.issues.map((issue, i) => (
          <article id={issue.slug} key={issue.slug} className="scroll-mt-28 rounded-[32px] bg-white ring-1 ring-line overflow-hidden grid lg:grid-cols-[0.85fr_1.15fr]">
            <div className="bg-teal-800 text-white p-8 md:p-12 relative overflow-hidden">
              <div aria-hidden className="absolute inset-0 rays opacity-70" />
              <div className="relative">
                <span className="grid place-items-center size-14 rounded-2xl bg-gold-500 text-teal-950">
                  <Icon name={icons[i]} className="size-7" />
                </span>
                <h2 className="font-display mt-8 text-4xl font-semibold">{issue.title}</h2>
                <p className="mt-4 text-teal-100/90 text-lg leading-relaxed">{issue.problem}</p>
              </div>
            </div>
            <div className="p-8 md:p-12">
              <ol className="space-y-5">
                {issue.plan.map((p, j) => (
                  <li key={p} className="flex gap-4">
                    <span className="font-display shrink-0 grid place-items-center size-9 rounded-full bg-gold-100 text-gold-600 font-semibold">{j + 1}</span>
                    <p className="text-lg leading-relaxed pt-1">{p}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-8 rounded-2xl bg-teal-50 px-5 py-4 font-semibold text-teal-800">{issue.measure}</p>
            </div>
          </article>
        ))}
        <div className="text-center pt-6">
          <ButtonLink href={`/${lang}/contact?topic=idea`} variant="teal">
            {t.contact.topics.idea}
          </ButtonLink>
        </div>
      </Container>
    </>
  );
}
