import { redirect } from "../http";
import { tx, audit, now, newId, type GrievanceStatus, type Post } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { builtInPosts, mergePosts } from "../content";

const s = (v: FormDataEntryValue | null, max = 200) => String(v || "").trim().slice(0, max);

/* ---------- Grievances ---------- */
export async function updateGrievance(fd: FormData) {
  const u = await requireAdmin();
  if (!can.grievances(u)) return;
  const id = s(fd.get("id"), 60);
  const status = s(fd.get("status"), 20) as GrievanceStatus;
  const publicUpdate = s(fd.get("publicUpdate"), 1000);
  const note = s(fd.get("note"), 2000);
  const assignedTo = s(fd.get("assignedTo"), 120);
  if (!["new", "in_review", "forwarded", "resolved", "closed"].includes(status)) return;
  await tx((db) => {
    const g = db.grievances.find((x) => x.id === id);
    if (!g || !inScope(u, g)) return;
    const changes: string[] = [];
    if (g.status !== status) changes.push(`status ${g.status} → ${status}`);
    if (publicUpdate !== (g.publicUpdate || "")) changes.push("public update changed");
    if (assignedTo !== (g.assignedTo || "")) changes.push(`assigned to ${assignedTo || "nobody"}`);
    g.status = status;
    g.publicUpdate = publicUpdate || undefined;
    g.assignedTo = assignedTo || undefined;
    if (note) g.notes.unshift({ at: now(), by: u.name, text: note });
    if (changes.length) g.notes.unshift({ at: now(), by: u.name, text: changes.join("; ") });
    g.updatedAt = now();
    audit(db, { actor: u.email, action: "grievance.update", target: g.ticketNo, detail: changes.join("; ") || "note" });
  });
}

/* ---------- News posts ---------- */
const slugify = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

export type SavePostResult = { ok: false; error: string };

/** Saves a post and goes to its page. Returns a message when it could not be saved. */
export async function savePost(fd: FormData): Promise<SavePostResult | undefined> {
  const u = await requireAdmin();
  if (!can.editContent(u)) return { ok: false, error: "You cannot edit news." };
  const id = s(fd.get("id"), 60);
  const status: Post["status"] = s(fd.get("status")) === "published" ? "published" : "draft";
  const saved = await tx((db): SavePostResult | { ok: true; id: string } => {
    const old = id ? mergePosts(db).find((x) => x.id === id) : undefined;
    if (id && !old) return { ok: false, error: "That post was deleted. Copy your text into a new post to keep it." };
    // Each language is kept as written; an empty one shows the other on the website (see allPosts).
    const read = (n: string, max: number) => s(fd.get(n), max * 2).replace(/\r\n/g, "\n").slice(0, max);
    const pick = (k: string, max: number) => ({ te: read(`${k}Te`, max), en: read(`${k}En`, max) });
    const v = {
      title: pick("title", 200),
      tag: pick("tag", 40),
      excerpt: pick("excerpt", 400),
      body: pick("body", 20000),
      date: /^\d{4}-\d{2}-\d{2}$/.test(s(fd.get("date"), 10)) ? s(fd.get("date"), 10) : now().slice(0, 10),
      status,
    };
    if (!v.title.te && !v.title.en) return { ok: false, error: "Write a headline, in Telugu or English." };
    if (status === "published" && !v.body.te && !v.body.en) return { ok: false, error: "Write the full text before publishing, or save it as a draft." };
    const t = now();
    const stored = db.posts.find((x) => x.id === id);
    if (stored) {
      Object.assign(stored, v, { updatedAt: t });
      audit(db, { actor: u.email, action: "post.update", target: stored.slug, detail: status });
      return { ok: true, id: stored.id };
    }
    // A new post, or the first change to a built-in one, which keeps its address.
    let slug = old?.slug || slugify(v.title.en) || `post-${Date.now()}`;
    if (!old) {
      const taken = new Set([...db.posts, ...builtInPosts()].map((x) => x.slug));
      while (taken.has(slug)) slug = `${slug}-2`;
    }
    const p: Post = { id: newId(), slug, ...v, createdBy: u.name, createdAt: t, updatedAt: t };
    db.posts.push(p);
    audit(db, { actor: u.email, action: old ? "post.update" : "post.create", target: slug, detail: status });
    return { ok: true, id: p.id };
  });
  if (!saved.ok) return saved;
  redirect(`/admin/content/posts/${saved.id}?saved=1`);
}

export async function deletePost(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editContent(u)) return;
  const id = s(fd.get("id"), 60);
  await tx((db) => {
    const p = mergePosts(db).find((x) => x.id === id);
    if (!p) return;
    db.posts = db.posts.filter((x) => x.id !== id);
    // A built-in post would come back once the saved copy is gone, so remember that it was deleted.
    if (builtInPosts().some((x) => x.slug === p.slug)) db.settings = { ...db.settings, hiddenPosts: [...(db.settings?.hiddenPosts || []), p.slug] };
    audit(db, { actor: u.email, action: "post.delete", target: p.slug });
  });
  redirect("/admin/content");
}

/* ---------- Site text ---------- */
export async function saveSettings(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editContent(u)) return;
  await tx((db) => {
    db.settings = {
      ...db.settings,
      noticeTe: s(fd.get("noticeTe"), 200) || undefined,
      noticeEn: s(fd.get("noticeEn"), 200) || undefined,
      founderQuoteTe: s(fd.get("founderQuoteTe"), 600) || undefined,
      founderQuoteEn: s(fd.get("founderQuoteEn"), 600) || undefined,
    };
    audit(db, { actor: u.email, action: "settings.update" });
  });
  redirect("/admin/content?saved=1");
}
