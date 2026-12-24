import Image from "@/components/Image";
import Link from "@/components/Link";
import { usePage } from "@/lib/page";
import { useView } from "@/lib/api";
import { useSiteLayout } from "@/lib/site-layout";
import { SiteMeta } from "@/components/Meta";
import { ButtonLink, Container, Icon, Kicker } from "@/components/site/ui";

const issueIcons = ["jobs", "water", "shield"];

export default function Home() {
  const { lang, t } = usePage();
  const data = useView("site.home", { lang });
  const { stats, posts } = data;
  const founderQuote = data.founderQuote || t.home.founderQuote;
  // Member and Volunteer always; Founding member and Core team only while the team has those forms switched on.
  const { foundingOpen, openRoles } = useSiteLayout();
  const paths = (
    [
      ["member", "join", "user", true],
      ["volunteer", "volunteer", "hands", true],
      ["founder", "founding-members", "star", foundingOpen],
      ["core", "core-team", "crown", openRoles.length > 0],
    ] as const
  ).filter((p) => p[3]);
  const featuredKey = foundingOpen ? "founder" : "member";
  const cols = { 2: "lg:grid-cols-2 max-w-4xl", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" }[paths.length] || "lg:grid-cols-4";
  const fmt = new Intl.NumberFormat(lang === "te" ? "te-IN" : "en-IN");

  return (
    <>
      <SiteMeta />
      {/* Hero */}
      <section className="relative overflow-hidden bg-teal-900 text-white">
        <div aria-hidden className="absolute inset-0 rays" />
        <div aria-hidden className="absolute inset-0 grain" />
        <div aria-hidden className="absolute -right-40 -top-40 size-[560px] rounded-full bg-gold-500/10 blur-3xl" />
        <Container className="relative grid lg:grid-cols-[1.1fr_1fr] gap-14 items-center pt-16 pb-24 md:pt-24 md:pb-32">
          <div>
            <div className="rise">
              <Kicker light>{t.home.eyebrow}</Kicker>
            </div>
            <h1 className="rise rise-2 font-display mt-6 text-[44px] leading-[1.04] md:text-7xl md:leading-[1.02] font-semibold tracking-tight text-balance">
              {t.home.title}
            </h1>
            <p className="rise rise-3 mt-7 text-lg md:text-xl leading-relaxed text-teal-100/90 max-w-xl">{t.home.lead}</p>
            <div className="rise rise-3 mt-10 flex flex-wrap gap-3">
              <ButtonLink href={`/${lang}/join`}>{t.home.ctaJoin}</ButtonLink>
              <ButtonLink href={`/${lang}/volunteer`} variant="light">
                {t.home.ctaVolunteer}
              </ButtonLink>
            </div>
            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-[15px] text-teal-100/85">
              {t.home.trust.map((x) => (
                <li key={x} className="flex items-center gap-2">
                  <span className="grid place-items-center size-5 rounded-full bg-gold-500/20 text-gold-400">
                    <Icon name="check" className="size-3.5" />
                  </span>
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative rise rise-2">
            <div aria-hidden className="absolute -inset-6 rounded-[40px] bg-gradient-to-br from-gold-400/30 to-transparent blur-2xl" />
            <figure className="relative rounded-[28px] overflow-hidden ring-1 ring-white/20 shadow-2xl shadow-black/40 rotate-[1.5deg]">
              <Image src="/brand/flag-large.webp" alt={`${t.brand.name} flag`} width={1536} height={1024} priority className="w-full h-auto" />
            </figure>
            <div className="absolute -bottom-7 left-6 md:-left-8 bg-white text-ink rounded-2xl shadow-xl px-5 py-4 flex items-center gap-4">
              <span className="grid place-items-center size-11 rounded-xl bg-gold-100 text-gold-600">
                <Icon name="hands" />
              </span>
              <span>
                <span className="block font-display text-2xl font-semibold leading-none">
                  {fmt.format(stats.founders)}
                  <span className="text-muted text-base font-sans"> / 100</span>
                </span>
                <span className="block text-[13px] text-muted mt-1">{t.founding.kicker}</span>
              </span>
            </div>
          </div>
        </Container>
        <div className="h-1.5 bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600" />
      </section>

      {/* Issues */}
      <section className="py-24 md:py-32">
        <Container>
          <div className="max-w-3xl">
            <Kicker>{t.home.issuesKicker}</Kicker>
            <h2 className="font-display mt-4 text-4xl md:text-5xl font-semibold tracking-tight text-balance">{t.home.issuesTitle}</h2>
            <p className="mt-5 text-lg text-muted leading-relaxed">{t.home.issuesLead}</p>
          </div>
          <div className="mt-14 grid md:grid-cols-3 gap-6">
            {t.issues.map((issue, i) => (
              <Link
                key={issue.slug}
                href={`/${lang}/ideas#${issue.slug}`}
                className="group relative rounded-3xl bg-white p-8 ring-1 ring-line hover:ring-teal-600/40 hover:-translate-y-1 hover:shadow-xl hover:shadow-teal-900/5 transition duration-300"
              >
                <span className="font-display absolute top-6 right-7 text-6xl font-semibold text-teal-50 group-hover:text-gold-100 transition">0{i + 1}</span>
                <span className="relative grid place-items-center size-14 rounded-2xl bg-teal-50 text-teal-700 group-hover:bg-teal-700 group-hover:text-white transition">
                  <Icon name={issueIcons[i]} className="size-7" />
                </span>
                <h3 className="relative font-display mt-8 text-2xl font-semibold">{issue.title}</h3>
                <p className="relative mt-3 text-muted leading-relaxed">{issue.short}</p>
                <span className="relative mt-6 inline-flex items-center gap-2 font-semibold text-teal-700">
                  {t.home.readPlan}
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="group-hover:translate-x-1 transition">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* Ways to join */}
      <section className="pb-24 md:pb-32">
        <Container>
          <div className="relative overflow-hidden rounded-[36px] bg-gold-50 ring-1 ring-gold-100 px-6 py-14 md:px-14 md:py-20">
            <div aria-hidden className="absolute -right-24 -bottom-24 size-80 rounded-full bg-gold-100" />
            <div className="relative max-w-2xl">
              <Kicker>{t.home.joinKicker}</Kicker>
              <h2 className="font-display mt-4 text-4xl md:text-5xl font-semibold tracking-tight text-balance">{t.home.joinTitle}</h2>
            </div>
            <div className={`relative mt-12 grid sm:grid-cols-2 ${cols} gap-5`}>
              {paths.map(([key, href, icon]) => {
                const p = t.home.paths[key];
                const featured = key === featuredKey;
                return (
                  <Link
                    key={key}
                    href={`/${lang}/${href}`}
                    className={`group flex flex-col rounded-3xl p-7 transition duration-300 hover:-translate-y-1 ${
                      featured ? "bg-teal-800 text-white shadow-xl shadow-teal-900/20" : "bg-white ring-1 ring-gold-100 hover:shadow-lg"
                    }`}
                  >
                    <span className={`grid place-items-center size-12 rounded-2xl ${featured ? "bg-gold-500 text-teal-950" : "bg-teal-50 text-teal-700"}`}>
                      <Icon name={icon} />
                    </span>
                    <span className="font-display mt-6 text-xl font-semibold">{p.title}</span>
                    <span className={`mt-2 leading-relaxed text-[15px] ${featured ? "text-teal-100/90" : "text-muted"}`}>{p.text}</span>
                    <span className={`mt-auto pt-6 font-semibold ${featured ? "text-gold-400" : "text-teal-700"}`}>{p.cta} →</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </Container>
      </section>

      {/* Values */}
      <section className="bg-teal-950 text-white py-24 md:py-32 relative overflow-hidden">
        <div aria-hidden className="absolute inset-0 grain" />
        <Container className="relative">
          <div className="max-w-2xl">
            <Kicker light>{t.home.valuesKicker}</Kicker>
            <h2 className="font-display mt-4 text-4xl md:text-5xl font-semibold tracking-tight text-balance">{t.home.valuesTitle}</h2>
          </div>
          <ol className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/10 rounded-3xl overflow-hidden ring-1 ring-white/10">
            {t.values.map((v, i) => (
              <li key={v.title} className="bg-teal-950 p-8 hover:bg-teal-900 transition">
                <span className="font-display text-gold-400 text-lg font-semibold">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-display mt-3 text-2xl font-semibold">{v.title}</h3>
                <p className="mt-2 text-teal-100/80 leading-relaxed">{v.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Founder */}
      <section className="py-24 md:py-32">
        <Container className="grid lg:grid-cols-[0.9fr_1.1fr] gap-14 items-center">
          <div className="relative mx-auto w-full max-w-md">
            <div aria-hidden className="absolute -inset-4 rounded-[36px] bg-gold-100 rotate-[-3deg]" />
            <div className="relative aspect-[4/5] rounded-[28px] overflow-hidden bg-teal-800 grid place-items-center">
              {/* Replace with /public/founder.jpg when the photo is ready */}
              <Image src="/brand/mark.png" alt="" width={220} height={220} className="opacity-90 rounded-3xl" />
            </div>
          </div>
          <div>
            <Kicker>{t.home.founderKicker}</Kicker>
            <blockquote className="font-display mt-6 text-3xl md:text-[40px] leading-[1.25] font-medium tracking-tight text-balance">
              <span className="text-gold-500">“</span>
              {founderQuote}
              <span className="text-gold-500">”</span>
            </blockquote>
            <p className="mt-8 font-semibold text-lg">{t.home.founderName}</p>
            <p className="text-muted">{t.home.founderRole}</p>
          </div>
        </Container>
      </section>

      {/* Stats + news */}
      <section className="pb-24 md:pb-32">
        <Container>
          <h2 className="sr-only">{t.home.statsTitle}</h2>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-3xl overflow-hidden bg-line ring-1 ring-line">
            {[
              [fmt.format(stats.members), t.home.stats.members],
              [`${fmt.format(stats.founders)}`, t.home.stats.founders],
              [fmt.format(stats.districts), t.home.stats.districts],
              [fmt.format(stats.volunteers), t.home.stats.volunteers],
            ].map(([n, label]) => (
              <div key={label} className="bg-white p-7 md:p-9">
                <dt className="sr-only">{label}</dt>
                <dd className="font-display text-4xl md:text-5xl font-semibold text-teal-800">{n}</dd>
                <dd className="mt-2 text-muted text-[15px]">{label}</dd>
              </div>
            ))}
          </dl>

          {posts.length > 0 && (
            <>
              <div className="mt-24 flex items-end justify-between gap-6 flex-wrap">
                <h2 className="font-display text-4xl md:text-5xl font-semibold tracking-tight">{t.home.newsTitle}</h2>
                <Link href={`/${lang}/news`} className="font-semibold text-teal-700 hover:underline">
                  {t.home.allNews} →
                </Link>
              </div>
              <div className="mt-10 grid md:grid-cols-2 gap-6">
                {posts.map((p) => (
                  <Link key={p.slug} href={`/${lang}/news/${p.slug}`} className="group rounded-3xl bg-white ring-1 ring-line p-8 hover:ring-teal-600/40 hover:shadow-lg transition">
                    <div className="flex items-center gap-3 text-[13px]">
                      <span className="rounded-full bg-gold-100 text-gold-600 px-3 py-1 font-semibold">{p.tag}</span>
                      <time dateTime={p.date} className="text-muted">
                        {new Date(p.date).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" })}
                      </time>
                    </div>
                    <h3 className="font-display mt-5 text-2xl font-semibold group-hover:text-teal-700 transition">{p.title}</h3>
                    <p className="mt-3 text-muted leading-relaxed">{p.excerpt}</p>
                  </Link>
                ))}
              </div>
            </>
          )}
        </Container>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden bg-teal-800 text-white">
        <div aria-hidden className="absolute inset-0 rays" />
        <Container className="relative py-24 md:py-28 text-center">
          <h2 className="font-display text-4xl md:text-6xl font-semibold tracking-tight text-balance max-w-3xl mx-auto">{t.home.finalTitle}</h2>
          <p className="mt-6 text-lg text-teal-100/90 max-w-xl mx-auto">{t.home.finalLead}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <ButtonLink href={`/${lang}/join`}>{t.home.ctaJoin}</ButtonLink>
            <ButtonLink href={`/${lang}/volunteer`} variant="light">
              {t.nav.volunteer}
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
