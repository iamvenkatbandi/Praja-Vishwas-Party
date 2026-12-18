import { usePage } from "@/lib/page";
import { SiteMeta } from "@/components/Meta";
import { Container } from "@/components/site/ui";
import { privacy as legal } from "@/content/legal";

export default function Privacy() {
  const { lang, t } = usePage();
  return (
    <>
      <SiteMeta title={t.privacy.title} />
      <Container className="py-20 max-w-3xl">
        <h1 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">{t.privacy.title}</h1>
        <p className="mt-3 text-muted">{t.privacy.updated}</p>
        <div className="mt-12 space-y-10">
          {legal[lang].map((s) => (
            <section key={s.h}>
              <h2 className="font-display text-2xl font-semibold">{s.h}</h2>
              {s.p.map((p) => (
                <p key={p} className="mt-3 text-lg leading-relaxed text-ink/85">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </Container>
    </>
  );
}
