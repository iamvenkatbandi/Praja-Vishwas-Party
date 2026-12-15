import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { Container, PageHero } from "@/components/site/ui";
import MemberForm from "@/components/forms/MemberForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/volunteer">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.volunteer.kicker, description: t.volunteer.lead };
}

export default async function Volunteer({ params }: PageProps<"/[lang]/volunteer">) {
  const { lang, t } = await pageSetup(params);
  return (
    <>
      <PageHero kicker={t.volunteer.kicker} title={t.volunteer.title} lead={t.volunteer.lead} />
      <Container className="py-20 max-w-4xl">
        <MemberForm kind="volunteer" lang={lang} t={{ forms: t.forms, join: t.join }} successTitle={t.volunteer.successTitle} successText={t.volunteer.successText} />
      </Container>
    </>
  );
}
