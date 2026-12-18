import { useSearchParams } from "react-router";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container, Icon, PageHero } from "@/components/site/ui";
import ContactForm from "@/components/forms/ContactForm";

export default function Contact() {
  const { t } = usePage();
  const [sp] = useSearchParams();
  return (
    <>
      <SiteMeta title={t.contact.kicker} />
      <PageHero kicker={t.contact.kicker} title={t.contact.title} lead={t.contact.lead} />
      <Container className="py-20 grid lg:grid-cols-[1.3fr_0.7fr] gap-10 items-start">
        <ContactForm t={{ forms: t.forms, contact: t.contact }} topic={sp.get("topic") ?? undefined} />
        <aside className="rounded-3xl bg-white ring-1 ring-line p-8">
          <span className="grid place-items-center size-12 rounded-2xl bg-teal-50 text-teal-700"><Icon name="pin" /></span>
          <h2 className="font-display mt-6 text-2xl font-semibold">{t.contact.officeTitle}</h2>
          <p className="mt-3 text-muted leading-relaxed">{t.contact.officeText}</p>
        </aside>
      </Container>
    </>
  );
}
