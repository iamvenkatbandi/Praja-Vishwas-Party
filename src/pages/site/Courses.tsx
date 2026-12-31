import { SiteMeta } from "@/components/Meta";
import Link from "@/components/Link";
import { Container, PageHero } from "@/components/site/ui";
import { courseText, fill } from "@/content/courses";
import { useView } from "@/lib/api";
import { levels } from "@/lib/courses";
import { usePage } from "@/lib/page";
import { Bar, SignedIn, SignIn, bigBtn, gold, line } from "./courseParts";

/** The party school: every course, and how far the member has come. */
export default function Courses() {
  const { lang } = usePage();
  const w = courseText[lang];
  const { me, courses } = useView("learn.courses");
  return (
    <>
      <SiteMeta title={w.kicker} description={w.lead} />
      <PageHero kicker={w.kicker} title={w.title} lead={w.lead} />
      <Container className="py-14">
        <div className="mx-auto max-w-4xl space-y-10">
          {me && <SignedIn me={me} lang={lang} />}
          {!courses.length && <p className="text-center text-lg text-muted">{w.none}</p>}
          {([1, 2, 3] as const).map((level) => {
            const list = courses.filter((c) => c.level === level);
            return list.length > 0 && (
              <section key={level}>
                <h2 className="font-display mb-4 text-2xl font-semibold">{levels[level][lang]}</h2>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {list.map((c) => {
                    const live = c.open || c.closed;
                    return (
                      <li key={c.id} className={`flex flex-col rounded-3xl p-6 ring-1 ring-line ${live ? "bg-white" : "bg-white/60"}`}>
                        <h3 className="font-display text-xl font-semibold leading-snug">{c.title[lang] || c.title.en}</h3>
                        <p className="mt-2 text-[15px] leading-relaxed text-muted">{c.about[lang] || c.about.en}</p>
                        {live && <p className="mt-3 text-[14px] font-medium text-teal-800">{fill(w.lessons, { n: c.lessons })} · {fill(w.minutes, { n: c.minutes })}</p>}
                        {me && c.done > 0 && (
                          <div className="mt-4 space-y-1.5">
                            <Bar share={c.done / c.lessons} done={c.passed} />
                            <p className="text-[14px] text-muted">{c.passed ? w.passed : fill(w.doneOf, { a: c.done, b: c.lessons })}</p>
                          </div>
                        )}
                        <div className="mt-auto pt-5">
                          {live ? (
                            <Link href={`/${lang}/courses/${c.id}`} className={`${bigBtn} ${c.passed ? line : gold} w-full`}>{c.certificate ? w.certificate : c.done ? w.goOn : w.open}</Link>
                          ) : (
                            <span className="inline-block rounded-full bg-gold-100 px-4 py-1.5 text-[14px] font-semibold">{w.soon}</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {!me && courses.some((c) => c.open) && <SignIn />}
          <p className="text-[14px] leading-relaxed text-muted">{w.privacy}</p>
        </div>
      </Container>
    </>
  );
}
