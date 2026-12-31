import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import { SiteMeta } from "@/components/Meta";
import Link from "@/components/Link";
import { Container } from "@/components/site/ui";
import { FormCard } from "@/components/forms/fields";
import { lessonAnswer, lessonQuestions } from "@/actions";
import { courseText, fill } from "@/content/courses";
import { queryClient, useView } from "@/lib/api";
import type { AskedQuestion } from "@/lib/courses";
import type { Locale } from "@/lib/locales";
import { usePage } from "@/lib/page";
import { Alert, Ask, bigBtn, gold, line, teal } from "./courseParts";
import { LessonPlayer } from "./LessonPlayer";

/** One lesson: the film, then its three questions. */
export default function Lesson() {
  const { lang } = usePage();
  const { id = "", n = "" } = useParams();
  const { course: c } = useView("learn.course", { id });
  const i = Number(n) - 1;
  const l = c.lessons[i];
  if (!l || !c.may || !l.open) return <Navigate to={`/${lang}/courses/${id}`} replace />;
  return <LessonPage key={l.id} course={c} index={i} lang={lang} />;
}

type C = ReturnType<typeof useView<"learn.course">>["course"];

function LessonPage({ course: c, index: i, lang }: { course: C; index: number; lang: Locale }) {
  const w = courseText[lang];
  const l = c.lessons[i];
  const here = `/${lang}/courses/${c.id}`;
  const [film, setFilm] = useState<Locale>(l.langs.includes(lang) ? lang : l.langs[0]);
  const [heard, setHeard] = useState(l.listened);
  const onHeard = useCallback(() => {
    setHeard(true);
    void queryClient.invalidateQueries({ queryKey: ["learn.course"] });
  }, []);
  return (
    <>
      <SiteMeta title={`${l.title[lang]} · ${c.title[lang]}`} description={l.about[lang]} />
      <Container className="py-8 md:py-12">
        <div className="mx-auto max-w-3xl space-y-8">
          <header>
            <Link href={here} className="text-[15px] font-semibold text-teal-700 hover:underline">← {c.title[lang]}</Link>
            <p className="mt-4 text-[14px] font-semibold text-gold-600">{fill(w.lessonOf, { a: i + 1, b: c.lessons.length })}</p>
            <h1 className="font-display text-3xl font-semibold leading-tight">{l.title[lang]}</h1>
            <p className="mt-2 leading-relaxed text-muted">{l.about[lang]}</p>
          </header>
          {l.langs.length > 1 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={w.watchIn}>
              <span className="mr-1 text-[15px] text-muted">{w.watchIn}</span>
              {l.langs.map((k) => (
                <button key={k} type="button" aria-pressed={film === k} onClick={() => setFilm(k)} className={`min-h-11 rounded-full px-5 text-[15px] font-semibold ring-1 ${film === k ? "bg-teal-700 text-white ring-teal-700" : "bg-white ring-line hover:bg-teal-50"}`}>{w.langs[k]}</button>
              ))}
            </div>
          )}
          {film && <LessonPlayer key={film} course={c.id} lesson={l.id} film={film} lang={lang} title={l.title[lang]} onHeard={onHeard} />}
          {heard ? <Questions course={c} index={i} lang={lang} /> : <p className="rounded-3xl bg-white px-6 py-5 text-muted ring-1 ring-line">{w.questionsLocked}</p>}
        </div>
      </Container>
    </>
  );
}

function Questions({ course: c, index: i, lang }: { course: C; index: number; lang: Locale }) {
  const w = courseText[lang];
  const l = c.lessons[i];
  const here = `/${lang}/courses/${c.id}`;
  const [list, setList] = useState<AskedQuestion[] | null>(null);
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const [wrong, setWrong] = useState<string[]>([]);
  const [done, setDone] = useState(l.done);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (done) return;
    let live = true;
    void lessonQuestions(c.id, l.id).catch(() => null).then((r) => {
      if (!live) return;
      if (r && "questions" in r) setList(r.questions);
      else setError(r ? w.errors[r.error] : w.errors.generic);
    });
    return () => {
      live = false;
    };
  }, [c.id, l.id, done, w]);
  const send = async () => {
    setBusy(true);
    setError("");
    const r = await lessonAnswer(c.id, l.id, chosen).catch(() => null);
    setBusy(false);
    if (!r || "error" in r) return setError(r ? w.errors[r.error] : w.errors.generic);
    setWrong(r.wrong);
    if (r.done) setDone(true);
  };
  if (done) {
    const last = i === c.lessons.length - 1;
    return (
      <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-teal-800 px-6 py-6 text-white">
        <p className="font-display text-2xl font-semibold">✓ {w.lessonDone}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={here} className={`${bigBtn} ${line}`}>{w.toCourse}</Link>
          <Link href={last ? `${here}/test` : `${here}/${i + 2}`} className={`${bigBtn} ${gold}`}>{last ? w.toTest : w.next}</Link>
        </div>
      </div>
    );
  }
  return (
    <FormCard title={w.questions}>
      <p className="-mt-5 mb-6 text-muted">{w.questionsText}</p>
      {list && (
        <div className="space-y-8">
          {list.map((q, n) => (
            <Ask
              key={q.id} q={q} n={n + 1} of={list.length} lang={lang} chosen={chosen[q.id]} wrong={wrong.includes(q.id)}
              onChoose={(x) => { setChosen((v) => ({ ...v, [q.id]: x })); setWrong((v) => v.filter((k) => k !== q.id)); }}
            />
          ))}
          {wrong.length > 0 && <Alert>{fill(w.someWrong, { n: wrong.length })}</Alert>}
          <button type="button" onClick={() => void send()} disabled={busy || list.some((q) => chosen[q.id] === undefined)} className={`${bigBtn} ${teal}`}>{w.check}</button>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </FormCard>
  );
}
