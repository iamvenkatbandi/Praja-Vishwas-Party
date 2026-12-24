import { useState } from "react";
import { useParams } from "react-router";
import Link from "@/components/Link";
import RichText from "@/components/RichText";
import { SiteMeta } from "@/components/Meta";
import { ButtonLink, Container, Icon, Kicker, PageHero } from "@/components/site/ui";
import { factText, verdictColors, verdictKeys, type Verdict } from "@/content/factcheck";
import { useView } from "@/lib/api";
import { usePage } from "@/lib/page";
import { paragraphs } from "@/lib/paragraphs";
import { whatsappShare } from "@/lib/referral";

const fmtDay = (iso: string, lang: string) => new Date(iso).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** ✕ wrong, ! careful, ◐ partly, ✓ right. The word always stands next to it, so colour is never the only sign. */
function Sign({ verdict, className = "size-7" }: { verdict: Verdict; className?: string }) {
  const color = verdictColors[verdict];
  return (
    <svg viewBox="0 0 40 40" className={`${className} shrink-0`} aria-hidden fill="none" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="20" cy="20" r="20" fill={color} />
      {verdict === "true" ? <path d="M11.5 21l6 6L29 14" stroke="#fff" strokeWidth="4.5" />
        : verdict === "partly" ? <><circle cx="20" cy="20" r="10.5" stroke="#fff" strokeWidth="2.5" /><path d="M20 9.5a10.5 10.5 0 0 1 0 21z" fill="#fff" /></>
        : verdict === "misleading" || verdict === "unproven" ? <><path d="M20 10v12" stroke="#fff" strokeWidth="4.5" /><circle cx="20" cy="29" r="2.8" fill="#fff" /></>
        : <path d="M13 13l14 14M27 13L13 27" stroke="#fff" strokeWidth="4.5" />}
    </svg>
  );
}

export default function FactChecks() {
  const { lang } = usePage();
  const t = factText[lang];
  const { facts } = useView("site.facts", { lang });
  const [kind, setKind] = useState<"" | "result" | "info">("");
  const list = facts.filter((f) => !kind || (f.kind === "info") === (kind === "info"));
  return (
    <>
      <SiteMeta title={t.nav} description={t.lead} />
      <PageHero kicker={t.kicker} title={t.title} lead={t.lead} />

      <Container className="py-16 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h2 className="font-display text-3xl font-semibold md:text-4xl">{t.latest}</h2>
          {facts.length > 0 && (
            <div role="group" aria-label={t.latest} className="flex flex-wrap gap-2">
              {(["", "result", "info"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-11 rounded-full px-5 text-[15px] font-semibold transition ${kind === k ? "bg-teal-800 text-white" : "bg-white ring-1 ring-line hover:bg-teal-50"}`}>
                  {k ? t.kinds[k] : t.all}
                </button>
              ))}
            </div>
          )}
        </div>
        {list.length === 0 ? (
          <p className="mt-8 border-y border-line py-10 text-lg text-muted">{facts.length ? t.emptyFilter : t.empty}</p>
        ) : (
          <ul className="mt-8 border-t border-line">
            {list.map((f) => (
              <li key={f.refNo} className="border-b border-line">
                <Link href={`/${lang}/fact-check/${f.refNo}`} className="group grid gap-x-10 gap-y-4 py-9 md:grid-cols-[210px_minmax(0,1fr)]">
                  <div>
                    {f.kind === "info" ? (
                      <span className="inline-flex items-center gap-2.5 text-lg font-bold text-teal-700"><Icon name="doc" className="size-7" />{t.kinds.info}</span>
                    ) : (
                      <span className="inline-flex items-center gap-2.5 text-lg font-bold leading-snug" style={{ color: verdictColors[f.verdict] }}><Sign verdict={f.verdict} />{t.verdicts[f.verdict]}</span>
                    )}
                    <time dateTime={f.date} className="mt-2 block text-[15px] text-muted">{fmtDay(f.date, lang)}</time>
                  </div>
                  <div className="max-w-3xl">
                    <h3 className="font-display text-2xl font-semibold leading-snug transition group-hover:text-teal-700 md:text-[28px]">{f.title}</h3>
                    {f.kind !== "info" && f.claim && <p className="mt-3 text-muted"><span className="font-semibold">{t.claim}: </span>“{f.claim}”</p>}
                    <p className="mt-2 text-lg leading-relaxed">{f.truth}</p>
                    <span className="mt-4 inline-block font-semibold text-teal-700 underline decoration-gold-500 decoration-2 underline-offset-4">{t.read}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>

      <section className="bg-white">
        <Container className="grid gap-14 py-16 md:py-20 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-semibold">{t.howTitle}</h2>
            <ol className="mt-8 space-y-7">
              {t.how.map((s, i) => (
                <li key={s.t} className="flex gap-5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full font-bold text-teal-700 ring-2 ring-teal-700">{i + 1}</span>
                  <div><h3 className="text-lg font-semibold">{s.t}</h3><p className="mt-1 leading-relaxed text-muted">{s.d}</p></div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <h2 className="font-display text-3xl font-semibold">{t.verdictsTitle}</h2>
            <dl className="mt-8 divide-y divide-line border-y border-line">
              {verdictKeys.map((v) => (
                <div key={v} className="flex gap-4 py-4">
                  <Sign verdict={v} className="mt-0.5 size-8" />
                  <div><dt className="font-bold" style={{ color: verdictColors[v] }}>{t.verdicts[v]}</dt><dd className="leading-relaxed text-muted">{t.verdictMeaning[v]}</dd></div>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      <section className="bg-teal-900 text-white">
        <Container className="grid gap-12 py-16 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-semibold">{t.sendTitle}</h2>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-teal-100/90">{t.sendText}</p>
            <ButtonLink href={`/${lang}/contact?topic=factcheck`} className="mt-7">{t.sendButton}</ButtonLink>
          </div>
          <div className="md:border-l md:border-white/15 md:pl-12">
            <h2 className="font-display text-3xl font-semibold">{t.wrongTitle}</h2>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-teal-100/90">{t.wrongText}</p>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-teal-100/75">{t.notIndependent}</p>
          </div>
        </Container>
      </section>
    </>
  );
}

export function FactCheckPage() {
  const { lang } = usePage();
  const t = factText[lang];
  const { ref } = useParams();
  const { fact: f } = useView("site.fact", { lang, ref });
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/${lang}/fact-check/${f.refNo}`;
  const color = verdictColors[f.verdict];
  const checked = f.kind !== "info";
  return (
    <article className="py-14 md:py-20">
      <SiteMeta title={f.title} description={f.truth || f.points[0]} />
      <Container className="max-w-3xl">
        <Link href={`/${lang}/fact-check`} className="font-semibold text-teal-700">← {t.back}</Link>
        <div className="mt-10"><Kicker>{t.kinds[f.kind]}{checked ? `: ${t.media[f.media]}` : ""}</Kicker></div>
        <h1 className="font-display mt-4 text-balance text-4xl font-semibold tracking-tight md:text-5xl">{f.title}</h1>
        <p className="mt-4 text-muted"><time dateTime={f.date}>{fmtDay(f.date, lang)}</time> · {f.refNo}</p>

        {f.correction && (
          <p className="mt-8 rounded-2xl bg-gold-50 px-5 py-4 leading-relaxed ring-1 ring-gold-400/50">
            <strong>{t.updated}{f.correctedAt ? ` (${fmtDay(f.correctedAt, lang)})` : ""}: </strong>{f.correction}
          </p>
        )}

        {checked && (
          <section className="mt-10 overflow-hidden rounded-3xl bg-white ring-1 ring-line">
            <div className="p-7 md:p-9">
              <h2 className="font-semibold text-gold-600">{f.kind === "counter" ? t.shared : t.claim}</h2>
              <p className="mt-3 text-xl leading-relaxed md:text-2xl">“{f.claim}”</p>
              {f.seenOn && <p className="mt-4 text-[15px] text-muted">{t.seenOn}: {f.seenOn}</p>}
            </div>
            <div className="flex items-center gap-5 px-7 py-6 text-white md:px-9" style={{ background: color }}>
              <span className="rounded-full ring-4 ring-white"><Sign verdict={f.verdict} className="size-12" /></span>
              <p><span className="block text-[15px] opacity-90">{t.verdict}</span><strong className="block text-3xl leading-tight">{t.verdicts[f.verdict]}</strong></p>
            </div>
            <div className="p-7 md:p-9">
              <h2 className="font-semibold text-teal-700">{t.truth}</h2>
              <p className="mt-3 text-xl font-semibold leading-relaxed md:text-2xl">{f.truth}</p>
            </div>
          </section>
        )}
        {!checked && f.points.length > 0 && (
          <ol className="mt-10 divide-y divide-line border-y border-line">
            {f.points.map((p, i) => (
              <li key={i} className="flex gap-5 py-5 text-xl leading-relaxed">
                <span className="grid size-10 shrink-0 place-items-center rounded-full text-base font-bold text-teal-700 ring-2 ring-teal-700">{i + 1}</span>
                <span className="pt-1">{p}</span>
              </li>
            ))}
          </ol>
        )}

        {f.body && (
          <section className="mt-12">
            <h2 className="font-display text-3xl font-semibold">{t.explain}</h2>
            <div className="mt-5 space-y-6 text-lg leading-[1.85] text-ink/90"><RichText paragraphs={paragraphs(f.body)} /></div>
          </section>
        )}

        <section className="mt-12">
          <h2 className="font-display text-3xl font-semibold">{t.sources}</h2>
          <ol className="mt-5 list-decimal space-y-3 pl-6 text-lg marker:font-semibold marker:text-teal-700">
            {f.sources.map((s, i) => (
              <li key={i} className="pl-2">{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-words font-semibold text-teal-700 underline">{s.name}</a> : s.name}{s.shows && <span className="block text-muted">{s.shows}</span>}</li>
            ))}
          </ol>
        </section>

        <div className="mt-12 flex flex-wrap gap-3">
          <a href={whatsappShare(`${checked ? `${t.kinds.result}: ${t.verdicts[f.verdict]}\n` : ""}${f.title}\n${link}`)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-gold-500 px-6 py-3.5 font-semibold text-teal-950 transition hover:bg-gold-400">{t.share}</a>
          <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true))} className="rounded-full px-6 py-3.5 font-semibold text-teal-700 ring-1 ring-teal-600/40 transition hover:bg-teal-50">{copied ? t.copied : t.copy}</button>
        </div>
        <p className="mt-10 border-t border-line pt-6 text-[15px] leading-relaxed text-muted">
          {t.notIndependent} <Link href={`/${lang}/contact?topic=factcheck`} className="font-semibold text-teal-700 underline">{t.wrongTitle}</Link>
        </p>
      </Container>
    </article>
  );
}
