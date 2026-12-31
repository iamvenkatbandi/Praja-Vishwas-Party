import { useState } from "react";
import { useParams } from "react-router";
import { Check, Lock, Play } from "lucide-react";
import { SiteMeta } from "@/components/Meta";
import Link from "@/components/Link";
import { Container } from "@/components/site/ui";
import { FormCard } from "@/components/forms/fields";
import { claimCertificate } from "@/actions";
import { courseText, fill } from "@/content/courses";
import { useView } from "@/lib/api";
import { usePage } from "@/lib/page";
import { Alert, Bar, SignedIn, SignIn, bigBtn, gold, teal } from "./courseParts";
import { CertificatePaper } from "./CertificatePaper";

/** One course: its lessons in order, the final test and the certificate. */
export default function Course() {
  const { lang } = usePage();
  const w = courseText[lang];
  const { id = "" } = useParams();
  const { me, course: c, test, certificate } = useView("learn.course", { id });
  const done = c.lessons.filter((l) => l.done).length;
  const here = `/${lang}/courses/${c.id}`;
  const next = c.lessons.findIndex((l) => !l.done);
  return (
    <>
      <SiteMeta title={c.title[lang]} description={c.about[lang]} />
      <section className="bg-teal-900 text-white">
        <Container className="pt-14 pb-12">
          <div className="mx-auto max-w-3xl">
            <Link href={`/${lang}/courses`} className="text-[15px] font-semibold text-gold-400 hover:underline">← {w.back}</Link>
            <h1 className="font-display mt-4 text-3xl font-semibold leading-tight md:text-5xl">{c.title[lang]}</h1>
            <p className="mt-4 text-lg leading-relaxed text-teal-100/90">{c.about[lang]}</p>
            <p className="mt-4 text-[15px] font-medium text-gold-400">{fill(w.lessons, { n: c.lessons.length })} · {fill(w.minutes, { n: c.minutes })}</p>
          </div>
        </Container>
      </section>
      <Container className="py-12">
        <div className="mx-auto max-w-3xl space-y-8">
          {me ? <SignedIn me={me} lang={lang} /> : c.open && <SignIn />}
          {c.closed && <p className="rounded-2xl bg-gold-50 px-5 py-4 ring-1 ring-gold-100">{w.courseClosed}</p>}
          {me && c.open && !c.may && <p className="rounded-2xl bg-gold-50 px-5 py-4 ring-1 ring-gold-100">{w.notForYou}</p>}

          {!certificate && (
            <FormCard title={w.how}>
              <ol className="-mt-2 space-y-3">
                {w.rules.map((r, i) => (
                  <li key={i} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-teal-700 text-[14px] font-bold text-white">{i + 1}</span><span className="leading-relaxed">{r}</span></li>
                ))}
              </ol>
            </FormCard>
          )}

          {certificate && me && <CertificatePaper certificate={certificate} me={me} lang={lang} />}

          <section>
            <h2 className="font-display mb-2 text-2xl font-semibold">{w.lessonsTitle}</h2>
            {me && <div className="mb-4 space-y-1.5"><Bar share={done / Math.max(1, c.lessons.length)} done={done === c.lessons.length} /><p className="text-[14px] text-muted">{fill(w.doneOf, { a: done, b: c.lessons.length })}</p></div>}
            <ol className="space-y-2.5">
              {c.lessons.map((l, i) => {
                const can = c.may && l.open;
                const row = (
                  <>
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full ${l.done ? "bg-teal-700 text-white" : can ? "bg-gold-500 text-teal-950" : "bg-line text-muted"}`}>
                      {l.done ? <Check className="size-5" aria-hidden /> : can ? <Play className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug">{i + 1}. {l.title[lang]}</span>
                      <span className="block text-[14px] text-muted">
                        {fill(w.min, { n: l.minutes })}
                        {can && ` · ${l.done ? w.again : l.listened ? w.questionsLeft : l.heard > 0 ? w.goOn : w.start}`}
                      </span>
                      {can && !l.done && l.heard > 0 && <span className="mt-1.5 block"><Bar share={l.heard} done={l.listened} /></span>}
                    </span>
                  </>
                );
                const cls = "flex items-center gap-4 rounded-2xl px-4 py-3.5 ring-1";
                return (
                  <li key={l.id}>
                    {can ? <Link href={`${here}/${i + 1}`} className={`${cls} bg-white transition hover:bg-teal-50 ${i === next ? "ring-2 ring-gold-500" : "ring-line"}`}>{row}</Link>
                      : <div className={`${cls} bg-white/60 ring-line`} title={me ? w.locked : w.signFirst}>{row}</div>}
                  </li>
                );
              })}
            </ol>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 ring-1 ring-line">
            <div>
              <h2 className="font-display text-xl font-semibold">{w.test}</h2>
              <p className="mt-1 text-[15px] text-muted">{test.passed ? fill(w.testPassed, { n: test.score ?? 0 }) : test.open ? w.testText : `${w.testText} ${w.testLocked}`}</p>
            </div>
            {!test.passed && (test.open && c.may ? <Link href={`${here}/test`} className={`${bigBtn} ${gold}`}>{w.testStart}</Link> : <Lock className="size-6 text-muted" aria-hidden />)}
          </section>

          {me && !certificate && <Claim id={c.id} lang={lang} verified={me.verified} steps={[c.lessons.every((l) => l.listened), c.lessons.every((l) => l.done), !!test.passed]} />}
          <p className="text-[14px] leading-relaxed text-muted">{w.privacy}</p>
        </div>
      </Container>
    </>
  );
}

function Claim({ id, lang, verified, steps }: { id: string; lang: "te" | "en"; verified: boolean; steps: boolean[] }) {
  const w = courseText[lang];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ready = steps.every(Boolean);
  const claim = async () => {
    setBusy(true);
    setError("");
    const r = await claimCertificate(id).catch(() => null);
    setBusy(false);
    if (!r || "error" in r) setError(r?.error === "notVerified" ? w.notVerified : r?.error === "signedOut" ? w.errors.signedOut : w.errors.generic);
  };
  return (
    <section className="rounded-3xl bg-teal-50 p-6 ring-1 ring-teal-100">
      <h2 className="font-display text-xl font-semibold">{w.certTitle}</h2>
      {ready ? (
        verified ? <button type="button" onClick={claim} disabled={busy} className={`${bigBtn} ${teal} mt-4`}>{w.getCert}</button> : <p className="mt-2 leading-relaxed">{w.notVerified}</p>
      ) : (
        <>
          <p className="mt-2 text-[15px] text-muted">{w.certNeeds}</p>
          <ul className="mt-3 space-y-2">
            {w.certLocked.map((x, i) => (
              <li key={x} className="flex items-center gap-2.5">{steps[i] ? <Check className="size-5 text-teal-700" aria-hidden /> : <Lock className="size-4.5 text-muted" aria-hidden />}{x}</li>
            ))}
          </ul>
        </>
      )}
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
    </section>
  );
}
