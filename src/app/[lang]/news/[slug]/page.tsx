import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageSetup } from "@/lib/page";
import { Container, Kicker } from "@/components/site/ui";
import en from "@/content/en";
import { locales } from "@/lib/locales";
import { allPosts } from "@/lib/content";

export const revalidate = 60;

export function generateStaticParams() {
  return locales.flatMap((lang) => en.posts.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/news/[slug]">): Promise<Metadata> {
  const { lang, t } = await pageSetup(params);
  const { slug } = await params;
  const p = (await allPosts(lang, t.posts)).find((x) => x.slug === slug);
  return p ? { title: p.title, description: p.excerpt } : {};
}

export default async function Post({ params }: PageProps<"/[lang]/news/[slug]">) {
  const { lang, t } = await pageSetup(params);
  const { slug } = await params;
  const p = (await allPosts(lang, t.posts)).find((x) => x.slug === slug);
  if (!p) notFound();
  return (
    <article className="py-20">
      <Container className="max-w-3xl">
        <Link href={`/${lang}/news`} className="text-teal-700 font-semibold">← {t.news.back}</Link>
        <div className="mt-10"><Kicker>{p.tag}</Kicker></div>
        <h1 className="font-display mt-4 text-4xl md:text-5xl font-semibold tracking-tight text-balance">{p.title}</h1>
        <time dateTime={p.date} className="mt-4 block text-muted">{new Date(p.date).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric" })}</time>
        <div className="mt-10 space-y-6 text-lg leading-[1.85] text-ink/90">
          {p.body.map((para) => <p key={para}>{para}</p>)}
        </div>
      </Container>
    </article>
  );
}
