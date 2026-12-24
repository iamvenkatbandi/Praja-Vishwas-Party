import Link from "@/components/Link";
import { useParams } from "react-router";
import { usePage } from "@/lib/page";
import { useView } from "@/lib/api";
import { SiteMeta } from "@/components/Meta";
import { Container, Kicker } from "@/components/site/ui";

export default function Post() {
  const { lang, t } = usePage();
  const { slug } = useParams();
  const { post: p } = useView("site.post", { lang, slug });
  return (
    <article className="py-20">
      <SiteMeta title={p.title} description={p.excerpt} />
      <Container className="max-w-3xl">
        <Link href={`/${lang}/news`} className="text-teal-700 font-semibold">← {t.news.back}</Link>
        <div className="mt-10"><Kicker>{p.tag}</Kicker></div>
        <h1 className="font-display mt-4 text-4xl md:text-5xl font-semibold tracking-tight text-balance">{p.title}</h1>
        <time dateTime={p.date} className="mt-4 block text-muted">{new Date(p.date).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" })}</time>
        <div className="mt-10 space-y-6 text-lg leading-[1.85] text-ink/90">
          {p.body.map((para, i) => <p key={i} className="whitespace-pre-line">{para}</p>)}
        </div>
      </Container>
    </article>
  );
}
