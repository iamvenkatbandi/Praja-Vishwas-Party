import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { Container, Icon, Kicker } from "@/components/site/ui";
import MemberForm from "@/components/forms/MemberForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/join">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.join.title, description: t.join.lead };
}

export default async function Join({ params, searchParams }: PageProps<"/[lang]/join">) {
  const { lang, t } = await pageSetup(params);
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref.slice(0, 12) : undefined;
  return (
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
        </div>
        <MemberForm kind="member" lang={lang} t={{ forms: t.forms, join: t.join }} successTitle={t.join.successTitle} successText={t.join.successText} refCode={ref} />
      </Container>
    </section>
  );
}
