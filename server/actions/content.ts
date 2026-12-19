import { redirect } from "../http";
import { tx, audit, now, newId, type GrievanceStatus, type Post } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { applicableRoles, openRoleSlugs } from "../forms";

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

export async function savePost(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editContent(u)) return;
  const id = s(fd.get("id"), 60);
  const pick = (k: string, max: number) => ({ te: s(fd.get(`${k}Te`), max), en: s(fd.get(`${k}En`), max) });
  const fill = (b: { te: string; en: string }) => ({ te: b.te || b.en, en: b.en || b.te });
  const title = fill(pick("title", 200));
  if (!title.en) return;
  const v = {
    title,
    tag: fill(pick("tag", 40)),
    excerpt: fill(pick("excerpt", 400)),
    body: fill(pick("body", 20000)),
    date: /^\d{4}-\d{2}-\d{2}$/.test(s(fd.get("date"), 10)) ? s(fd.get("date"), 10) : now().slice(0, 10),
    status: (s(fd.get("status")) === "published" ? "published" : "draft") as Post["status"],
  };
  const savedId = await tx((db) => {
    const t = now();
    if (id) {
      const p = db.posts.find((x) => x.id === id);
      if (!p) return null;
      Object.assign(p, v, { updatedAt: t });
      audit(db, { actor: u.email, action: "post.update", target: p.slug, detail: v.status });
      return p.id;
    }
    let slug = slugify(s(fd.get("slug"), 80) || v.title.en) || `post-${Date.now()}`;
    while (db.posts.some((x) => x.slug === slug)) slug = `${slug}-2`;
    const p: Post = { id: newId(), slug, ...v, createdBy: u.name, createdAt: t, updatedAt: t };
    db.posts.push(p);
    audit(db, { actor: u.email, action: "post.create", target: slug, detail: v.status });
    return p.id;
  });
  if (savedId) redirect(`/admin/content/posts/${savedId}?saved=1`);
}

export async function deletePost(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editContent(u)) return;
  const id = s(fd.get("id"), 60);
  await tx((db) => {
    const p = db.posts.find((x) => x.id === id);
    if (!p) return;
    db.posts = db.posts.filter((x) => x.id !== id);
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

/* ---------- Application forms on/off ---------- */
/** Opens or closes the Founding member form or one core team role's application form. */
export async function setApplicationForm(fd: FormData) {
  const u = await requireAdmin(["founder"]);
  if (!can.manageForms(u)) return;
  const form = String(fd.get("form") || "");
  const open = fd.get("open") === "1";
  if (form !== "founding" && !applicableRoles.includes(form)) return;
  await tx((db) => {
    const st = (db.settings ||= {});
    if (form === "founding") st.foundingFormOpen = open;
    else {
      const set = new Set(openRoleSlugs(st.openRoles));
      if (open) set.add(form);
      else set.delete(form);
      st.openRoles = applicableRoles.filter((r) => set.has(r));
    }
    audit(db, { actor: u.email, action: open ? "form.open" : "form.close", target: form });
  });
}
