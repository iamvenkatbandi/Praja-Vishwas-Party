import { useParams, useSearchParams } from "react-router";
import { usePage } from "@/lib/page";
import Link from "@/components/Link";
import { SiteMeta } from "@/components/Meta";
import { Container, Icon, Kicker } from "@/components/site/ui";
import MemberForm from "@/components/forms/MemberForm";

export default function Join() {
  const { lang, t } = usePage();
  const [sp] = useSearchParams();
  const { code } = useParams();
  // Personal links are /join/<code>; ?ref=<code> is the older form and still works.
  const ref = code || sp.get("ref") || undefined;
  return (
    <>
      <SiteMeta title={t.join.title} description={t.join.lead} />
      <section className="relative">
        <div aria-hidden className="absolute inset-x-0 top-0 h-[420px] bg-teal-900"><div className="absolute inset-0 rays" /></div>
        <Container className="relative grid lg:grid-cols-[0.9fr_1.1fr] gap-12 pt-16 pb-24">
          <div className="text-white lg:pt-8">
            <Kicker light>{t.join.kicker}</Kicker>
            <h1 className="font-display mt-5 text-5xl md:text-6xl font-semibold tracking-tight">{t.join.title}</h1>
            <p className="mt-6 text-lg text-teal-100/90 leading-relaxed">{t.join.lead}</p>
            <ul className="mt-10 space-y-4 rounded-3xl bg-white text-ink ring-1 ring-line p-7 shadow-xl shadow-teal-900/5">
              {t.join.benefits.map((b) => (
                <li key={b} className="flex gap-3 items-start">
                  <span className="mt-0.5 grid place-items-center size-6 shrink-0 rounded-full bg-gold-500 text-teal-950">
                    <Icon name="check" className="size-4" />
                  </span>
                  <span className="text-lg">{b}</span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[15px] text-ink/80">
              {t.invite.already}{" "}
              <Link href={`/${lang}/invite`} className="font-semibold text-teal-700 underline">{t.invite.getLink}</Link>{" · "}
              <Link href={`/${lang}/photo`} className="font-semibold text-teal-700 underline">{t.photo.addLink}</Link>
            </p>
          </div>
          <MemberForm kind="member" lang={lang} t={{ forms: t.forms, join: t.join, photo: t.photo }} successTitle={t.join.successTitle} successText={t.join.successText} refCode={ref} />
        </Container>
      </section>
    </>
  );
}
