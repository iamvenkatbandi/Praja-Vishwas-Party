import type { Metadata } from "next";
import { pageSetup } from "@/lib/page";
import { Container, Icon, PageHero } from "@/components/site/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/transparency">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.transparency.kicker, description: t.transparency.lead };
}

export default async function Transparency({ params }: PageProps<"/[lang]/transparency">) {
  const { t } = await pageSetup(params);
  const x = t.transparency;
  const cards = [
    { icon: "doc", title: x.statusTitle, text: x.statusText },
    { icon: "lock", title: x.fundsTitle, text: x.fundsText },
    { icon: "user", title: x.bearersTitle, text: x.bearersText },
    { icon: "shield", title: x.verifyTitle, text: x.verifyText },
  ];
  return (
    <>
      <PageHero kicker={x.kicker} title={x.title} lead={x.lead} />
      <Container className="py-20">
        <div className="grid md:grid-cols-2 gap-5">
          {cards.map((c) => (
            <section key={c.title} className="rounded-3xl bg-white ring-1 ring-line p-8">
              <span className="grid place-items-center size-12 rounded-2xl bg-teal-50 text-teal-700"><Icon name={c.icon} /></span>
              <h2 className="font-display mt-6 text-2xl font-semibold">{c.title}</h2>
              <p className="mt-3 text-lg text-muted leading-relaxed">{c.text}</p>
            </section>
          ))}
        </div>
        <section className="mt-10 rounded-[32px] bg-gold-50 ring-1 ring-gold-100 p-8 md:p-12">
          <h2 className="font-display text-3xl font-semibold">{x.conductTitle}</h2>
          <ul className="mt-6 grid md:grid-cols-2 gap-4">
            {x.conduct.map((c) => (
              <li key={c} className="flex gap-3 text-lg">
                <span className="mt-1 grid place-items-center size-6 shrink-0 rounded-full bg-teal-700 text-white"><Icon name="check" className="size-4" /></span>
                {c}
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  );
}
