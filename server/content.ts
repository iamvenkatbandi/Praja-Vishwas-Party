import en from "@/content/en";
import te from "@/content/te";
import { isJoinBox, type JoinBox } from "@/lib/join-boxes";
import { paragraphs } from "@/lib/paragraphs";
import { read, type Post, type PartyEvent, type SiteSettings } from "./db";

/** Reads for public pages. Never throw: the site must render even if the database is unreachable. */
export async function getSettings(): Promise<SiteSettings> {
  return read((db) => db.settings || {}).catch(() => ({}));
}

/** Boxes of the Join and Volunteer forms that may be left empty. */
export const joinOptional = (s: SiteSettings | undefined): JoinBox[] => (s?.joinOptional || []).filter(isJoinBox);

export async function publishedEvents(): Promise<PartyEvent[]> {
  return read((db) => db.events.filter((e) => e.status !== "draft").sort((a, b) => a.startsAt.localeCompare(b.startsAt))).catch(() => []);
}

export type PublicPost = { slug: string; tag: string; title: string; excerpt: string; date: string; body: string[] };

/** The id of a built-in post in the control room, until it is first saved there. */
export const BUILT_IN = "builtin-";

/** The launch posts that came with the website, in the same shape as posts written in the control room. */
export function builtInPosts(): Post[] {
  const telugu: PublicPost[] = te.posts;
  return (en.posts as PublicPost[]).map((e) => {
    const t = telugu.find((x) => x.slug === e.slug) ?? e;
    return {
      id: BUILT_IN + e.slug,
      slug: e.slug,
      tag: { te: t.tag, en: e.tag },
      title: { te: t.title, en: e.title },
      excerpt: { te: t.excerpt, en: e.excerpt },
      body: { te: t.body.join("\n\n"), en: e.body.join("\n\n") },
      date: e.date,
      status: "published",
      createdBy: "",
      createdAt: "",
      updatedAt: "",
    };
  });
}

/** Every post, newest first. A post saved in the control room replaces the built-in one with the same address. */
export function mergePosts(db: { posts: Post[]; settings: SiteSettings }): Post[] {
  const gone = new Set([...db.posts.map((p) => p.slug), ...(db.settings?.hiddenPosts || [])]);
  return [...db.posts, ...builtInPosts().filter((p) => !gone.has(p.slug))].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

/** Published posts for the website, in one language. */
export async function allPosts(lang: "te" | "en"): Promise<PublicPost[]> {
  const posts = await read(mergePosts).catch(builtInPosts);
  const other = lang === "te" ? "en" : "te";
  return posts
    .filter((p) => p.status === "published")
    .map((p) => ({
      slug: p.slug,
      tag: p.tag[lang] || p.tag[other] || (lang === "te" ? "వార్త" : "News"),
      title: p.title[lang] || p.title[other],
      excerpt: p.excerpt[lang] || p.excerpt[other],
      date: p.date,
      body: paragraphs(p.body[lang] || p.body[other]),
    }));
}
