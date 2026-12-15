import type { Metadata } from "next";
import Link from "next/link";
import { pageSetup } from "@/lib/page";
import { allPosts } from "@/lib/content";

export const revalidate = 60;
import { Container, Icon, PageHero } from "@/components/site/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/news">): Promise<Metadata> {
  const { t } = await pageSetup(params);
  return { title: t.news.title, description: t.news.lead };
}

export default async function News({ params }: PageProps<"/[lang]/news">) {
  const { lang, t } = await pageSetup(params);
  const posts = await allPosts(lang, t.posts);
  return (
    <>
      <PageHero kicker={t.news.kicker} title={t.news.title} lead={t.news.lead} />
      <Container className="py-20 grid lg:grid-cols-[1.4fr_0.6fr] gap-10 items-start">
        <div className="space-y-5">
          {posts.map((p) => (
            <Link key={p.slug} href={`/${lang}/news/${p.slug}`} className="group block rounded-3xl bg-white ring-1 ring-line p-8 hover:ring-teal-600/40 hover:shadow-lg transition">
              <div className="flex items-center gap-3 text-[13px]">
                <span className="rounded-full bg-gold-100 text-gold-600 px-3 py-1 font-semibold">{p.tag}</span>
                <time dateTime={p.date} className="text-muted">{new Date(p.date).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" })}</time>
              </div>
              <h2 className="font-display mt-5 text-3xl font-semibold group-hover:text-teal-700 transition">{p.title}</h2>
              <p className="mt-3 text-lg text-muted leading-relaxed">{p.excerpt}</p>
            </Link>
          ))}
        </div>
        <aside className="rounded-3xl bg-teal-800 text-white p-8 lg:sticky lg:top-28">
          <h2 className="font-display text-2xl font-semibold">{t.news.mediaKitTitle}</h2>
          <p className="mt-3 text-teal-100/90 leading-relaxed">{t.news.mediaKitText}</p>
          <a href="/brand/flag-large.webp" download="praja-vishwas-party-flag.webp" className="mt-6 inline-flex items-center gap-2 rounded-full bg-gold-500 text-teal-950 px-6 py-3.5 font-semibold hover:bg-gold-400 transition">
            <Icon name="download" className="size-5" /> {t.news.download}
          </a>
        </aside>
      </Container>
    </>
  );
}
