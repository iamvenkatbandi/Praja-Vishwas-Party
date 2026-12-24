import { useSearchParams } from "react-router";
import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import Link from "@/components/Link";
import { Container, Icon, PageHero } from "@/components/site/ui";
import ContactForm from "@/components/forms/ContactForm";

export default function Contact() {
  const { lang, t } = usePage();
  const [sp] = useSearchParams();
  return (
    <>
      <SiteMeta title={t.contact.kicker} />
      <PageHero kicker={t.contact.kicker} title={t.contact.title} lead={t.contact.lead} />
      <Container className="py-20 grid lg:grid-cols-[1.3fr_0.7fr] gap-10 items-start">
        <ContactForm key={sp.get("topic") ?? ""} t={{ forms: t.forms, contact: t.contact }} lang={lang} topic={sp.get("topic") ?? undefined} />
        <aside className="space-y-6">
          <div className="rounded-3xl bg-teal-800 text-white p-8">
            <h2 className="font-display text-2xl font-semibold">{t.contact.problemTitle}</h2>
            <p className="mt-3 text-teal-100/90 leading-relaxed">{t.contact.problemHint}</p>
            <Link href={`/${lang}/grievance`} className="mt-6 inline-flex rounded-full bg-gold-500 text-teal-950 px-6 py-3.5 font-semibold hover:bg-gold-400 transition">{t.contact.problemLink}</Link>
          </div>
          <div className="rounded-3xl bg-white ring-1 ring-line p-8">
          <span className="grid place-items-center size-12 rounded-2xl bg-teal-50 text-teal-700"><Icon name="pin" /></span>
          <h2 className="font-display mt-6 text-2xl font-semibold">{t.contact.officeTitle}</h2>
          <p className="mt-3 text-muted leading-relaxed">{t.contact.officeText}</p>
          </div>
        </aside>
      </Container>
    </>
  );
}
