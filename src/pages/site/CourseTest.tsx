import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import { SiteMeta } from "@/components/Meta";
import Link from "@/components/Link";
import { Container } from "@/components/site/ui";
import { testAnswer, testStart, type TestResult } from "@/actions";
import { courseText, fill } from "@/content/courses";
import { useView } from "@/lib/api";
import type { AskedQuestion } from "@/lib/courses";
import { usePage } from "@/lib/page";
import { Alert, Ask, bigBtn, gold, teal } from "./courseParts";

/** The final test. Every try has other questions, in another order. */
export default function CourseTest() {
  const { lang } = usePage();
  const w = courseText[lang];
  const { id = "" } = useParams();
  const { course: c, test } = useView("learn.course", { id });
  const [run, setRun] = useState(0);
  const [paper, setPaper] = useState<{ id: string; questions: AskedQuestion[] } | null>(null);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [result, setResult] = useState<TestResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const here = `/${lang}/courses/${id}`;
  const may = c.may && test.open && !test.passed;
  useEffect(() => {
    if (!may) return;
    let live = true;
    void testStart(id).catch(() => null).then((r) => {
      if (!live) return;
      if (r && "questions" in r) setPaper(r);
      else setError(r ? w.errors[r.error] : w.errors.generic);
    });
    return () => {
      live = false;
    };
  }, [id, run, may, w]);
  if (!may && !result) return <Navigate to={here} replace />;
  const send = async () => {
    if (!paper) return;
    setBusy(true);
    setError("");
    const r = await testAnswer(id, paper.id, chosen).catch(() => null);
    setBusy(false);
    if (!r || "error" in r) return setError(r ? w.errors[r.error] : w.errors.generic);
    setResult(r);
    window.scrollTo(0, 0);
  };
  const again = () => {
    setPaper(null);
    setChosen({});
    setResult(null);
    setRun((n) => n + 1);
  };
  const count = Object.keys(chosen).length;
  const score = result && { a: result.right, b: result.of };
  return (
    <>
      <SiteMeta title={`${w.test} · ${c.title[lang]}`} description={w.testText} />
      <Container className="py-8 md:py-12">
        <div className="mx-auto max-w-3xl space-y-8">
          <header>
            <Link href={here} className="text-[15px] font-semibold text-teal-700 hover:underline">← {c.title[lang]}</Link>
            <h1 className="font-display mt-4 text-3xl font-semibold">{w.test}</h1>
            <p className="mt-2 text-muted">{w.testText}</p>
          </header>
          {score ? (
            <section role="status" className={`rounded-3xl p-8 ${result.passed ? "bg-teal-800 text-white" : "bg-gold-50 ring-1 ring-gold-100"}`}>
              <h2 className="font-display text-2xl font-semibold">{fill(result.passed ? w.passTitle : w.failTitle, score)}</h2>
              <p className="mt-2 text-lg leading-relaxed">{result.passed ? w.passText : w.failText}</p>
              <div className="mt-6">
                {result.passed ? <Link href={here} className={`${bigBtn} ${gold}`}>{w.certTitle}</Link> : <button type="button" onClick={again} className={`${bigBtn} ${teal}`}>{w.retake}</button>}
              </div>
            </section>
          ) : paper && (
            <>
              <div className="space-y-9 rounded-3xl bg-white p-6 ring-1 ring-line sm:p-8">
                {paper.questions.map((q, i) => (
                  <Ask key={q.id} q={q} n={i + 1} of={paper.questions.length} lang={lang} chosen={chosen[q.id]} onChoose={(x) => setChosen((v) => ({ ...v, [q.id]: x }))} />
                ))}
              </div>
              <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white px-6 py-4 shadow-xl ring-1 ring-line">
                <p className="font-medium" aria-live="polite">{fill(w.answered, { a: count, b: paper.questions.length })}</p>
                <button type="button" onClick={() => void send()} disabled={busy || count < paper.questions.length} className={`${bigBtn} ${gold}`}>{w.send}</button>
              </div>
            </>
          )}
          {error && <Alert>{error}</Alert>}
        </div>
      </Container>
    </>
  );
}
