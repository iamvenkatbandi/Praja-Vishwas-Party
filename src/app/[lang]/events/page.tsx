import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { ButtonLink, Container, Icon, PageHero } from "@/components/site/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/events">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.events.kicker };
}

export default async function Events({ params }: PageProps<"/[lang]/events">) {
  const { lang, t } = await pageSetup(params);
  return (
    <>
      <PageHero kicker={t.events.kicker} title={t.events.title} lead={t.events.lead} />
      <Container className="py-24">
        <div className="rounded-[32px] border-2 border-dashed border-line p-12 text-center max-w-2xl mx-auto">
          <span className="mx-auto grid place-items-center size-14 rounded-2xl bg-teal-50 text-teal-700"><Icon name="pin" className="size-7" /></span>
          <p className="mt-6 text-lg text-muted leading-relaxed">{t.events.empty}</p>
          <div className="mt-8"><ButtonLink href={`/${lang}/join`}>{t.nav.join}</ButtonLink></div>
        </div>
      </Container>
    </>
  );
}
