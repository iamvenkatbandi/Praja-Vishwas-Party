import "server-only";
import { read, type Post, type PartyEvent, type SiteSettings } from "./db";

/** Reads for public pages. Never throw: the site must render even if the database is unreachable. */
export async function getSettings(): Promise<SiteSettings> {
  return read((db) => db.settings || {}).catch(() => ({}));
}

export async function publishedPosts(): Promise<Post[]> {
  return read((db) => db.posts.filter((p) => p.status === "published").sort((a, b) => b.date.localeCompare(a.date))).catch(() => []);
}

export async function publishedEvents(): Promise<PartyEvent[]> {
  return read((db) => db.events.filter((e) => e.status !== "draft").sort((a, b) => a.startsAt.localeCompare(b.startsAt))).catch(() => []);
}

export type PublicPost = { slug: string; tag: string; title: string; excerpt: string; date: string; body: string[] };

/** Posts written in the control room first, then the built-in launch posts. */
export async function allPosts(lang: "te" | "en", builtIn: PublicPost[]): Promise<PublicPost[]> {
  const fromDb = (await publishedPosts()).map((p) => ({
    slug: p.slug,
    tag: p.tag[lang] || p.tag.en,
    title: p.title[lang] || p.title.en,
    excerpt: p.excerpt[lang] || p.excerpt.en,
    date: p.date,
    body: (p.body[lang] || p.body.en).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean),
  }));
  const slugs = new Set(fromDb.map((p) => p.slug));
  return [...fromDb, ...builtIn.filter((p) => !slugs.has(p.slug))].sort((a, b) => b.date.localeCompare(a.date));
}
