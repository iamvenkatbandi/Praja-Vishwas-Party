import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { Container, Icon, PageHero } from "@/components/site/ui";
import ContactForm from "@/components/forms/ContactForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.contact.kicker };
}

export default async function Contact({ params, searchParams }: PageProps<"/[lang]/contact">) {
  const { t } = await pageSetup(params);
  const sp = await searchParams;
  return (
    <>
      <PageHero kicker={t.contact.kicker} title={t.contact.title} lead={t.contact.lead} />
      <Container className="py-20 grid lg:grid-cols-[1.3fr_0.7fr] gap-10 items-start">
        <ContactForm t={{ forms: t.forms, contact: t.contact }} topic={typeof sp.topic === "string" ? sp.topic : undefined} />
        <aside className="rounded-3xl bg-white ring-1 ring-line p-8">
          <span className="grid place-items-center size-12 rounded-2xl bg-teal-50 text-teal-700"><Icon name="pin" /></span>
          <h2 className="font-display mt-6 text-2xl font-semibold">{t.contact.officeTitle}</h2>
          <p className="mt-3 text-muted leading-relaxed">{t.contact.officeText}</p>
        </aside>
      </Container>
    </>
  );
}
