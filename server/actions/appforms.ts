import crypto from "node:crypto";
import { z } from "zod";
import { redirect } from "../http";
import { tx, read, audit, now, newId, type AppForm, type AppSubmission, type FormField, type FormFieldType } from "../db";
import { requireAdmin, currentAdmin, can } from "../auth";
import { defaultJoinOrder, isJoinBox, joinOrder } from "@/lib/join-boxes";
import { limited, type FormResult } from "./public";

/* Application forms that the team builds for any role, each with its own public link. */

const fieldTypes: FormFieldType[] = ["text", "textarea", "email", "phone", "number", "date", "url", "select", "radio", "checkboxes"];
export const choiceTypes: FormFieldType[] = ["select", "radio", "checkboxes"];
const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+$/g, "").trim().slice(0, max);

const fieldSchema = z.object({
  id: z.string().max(40).optional(),
  label: z.string(),
  type: z.enum(fieldTypes as [FormFieldType, ...FormFieldType[]]),
  required: z.boolean().optional(),
  help: z.string().optional(),
  options: z.array(z.string()).optional(),
});

/** Reads the questions sent by the form builder. Drops empty questions and empty choices. */
function parseFields(raw: string): FormField[] | null {
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = z.array(fieldSchema).max(60).safeParse(list);
  if (!parsed.success) return null;
  const seen = new Set<string>();
  return parsed.data
    .map((f) => {
      let id = f.id && /^[\w-]{4,40}$/.test(f.id) && !seen.has(f.id) ? f.id : crypto.randomBytes(5).toString("hex");
      while (seen.has(id)) id = crypto.randomBytes(5).toString("hex");
      seen.add(id);
      const options = choiceTypes.includes(f.type) ? Array.from(new Set((f.options || []).map((o) => clean(o, 120)).filter(Boolean))).slice(0, 40) : undefined;
      return { id, label: clean(f.label, 200), type: f.type, required: !!f.required, help: clean(f.help, 300) || undefined, options };
    })
    .filter((f) => f.label && (!choiceTypes.includes(f.type) || (f.options && f.options.length)));
}

async function manager() {
  const u = await requireAdmin(["founder"]);
  if (!can.manageForms(u)) redirect("/admin");
  return u;
}

/** Creates or updates a form's title, description and questions. */
export async function saveAppForm(fd: FormData) {
  const u = await manager();
  const id = clean(fd.get("id"), 60);
  const title = clean(fd.get("title"), 160);
  const description = clean(fd.get("description"), 3000);
  const fields = parseFields(String(fd.get("fields") || "[]"));
  if (!title || !fields) redirect(id ? `/admin/forms/${id}?error=1` : "/admin/forms/new?error=1");
  const savedId = await tx((db) => {
    const t = now();
    if (id) {
      const f = db.appForms.find((x) => x.id === id);
      if (!f) return null;
      Object.assign(f, { title, description: description || undefined, fields, updatedAt: t });
      audit(db, { actor: u.email, action: "appform.update", target: title });
      return f.id;
    }
    const f: AppForm = {
      id: newId(),
      slug: crypto.randomBytes(6).toString("base64url").replace(/[-_]/g, "x").toLowerCase(),
      title,
      description: description || undefined,
      fields,
      status: "draft",
      createdBy: u.name,
      createdAt: t,
      updatedAt: t,
    };
    db.appForms.push(f);
    audit(db, { actor: u.email, action: "appform.create", target: title });
    return f.id;
  });
  if (!savedId) redirect("/admin/forms");
  redirect(`/admin/forms/${savedId}?saved=1`);
}

/** Publishes a form (its link starts working) or turns it off. */
export async function setAppFormStatus(fd: FormData) {
  const u = await manager();
  const id = clean(fd.get("id"), 60);
  const status = clean(fd.get("status"), 20) as AppForm["status"];
  if (status !== "published" && status !== "closed") return;
  await tx((db) => {
    const f = db.appForms.find((x) => x.id === id);
    if (!f || !f.fields.length) return;
    f.status = status;
    if (status === "published") f.publishedAt = now();
    else f.closedAt = now();
    f.updatedAt = now();
    audit(db, { actor: u.email, action: `appform.${status}`, target: f.title });
  });
}

/** Deletes a form that nobody has applied through yet. Forms with applications are turned off instead. */
export async function deleteAppForm(fd: FormData) {
  const u = await manager();
  const id = clean(fd.get("id"), 60);
  const done = await tx((db) => {
    const f = db.appForms.find((x) => x.id === id);
    if (!f || db.appSubmissions.some((s) => s.formId === id)) return false;
    db.appForms = db.appForms.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "appform.delete", target: f.title });
    return true;
  });
  if (done) redirect("/admin/forms");
}

export const submissionStatuses: AppSubmission["status"][] = ["new", "reviewed", "shortlisted", "selected", "rejected"];

export async function setSubmissionStatus(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeApplicants(u)) return;
  const id = clean(fd.get("id"), 60);
  const status = clean(fd.get("status"), 20) as AppSubmission["status"];
  if (!submissionStatuses.includes(status)) return;
  await tx((db) => {
    const s = db.appSubmissions.find((x) => x.id === id);
    if (!s) return;
    s.status = status;
    s.updatedAt = now();
    audit(db, { actor: u.email, action: `appsubmission.${status}`, target: s.refNo });
  });
}

export async function addSubmissionNote(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeApplicants(u)) return;
  const id = clean(fd.get("id"), 60);
  const text = clean(fd.get("note"), 2000);
  if (!text) return;
  await tx((db) => {
    const s = db.appSubmissions.find((x) => x.id === id);
    if (!s) return;
    s.notes.unshift({ at: now(), by: u.name, text });
    s.updatedAt = now();
    audit(db, { actor: u.email, action: "appsubmission.note", target: s.refNo });
  });
}

/* ---------- Public: someone applies through a form's link ---------- */

/** Checks one answer. Returns the cleaned value, or an error key. */
function check(f: FormField, fd: FormData): { value: string | string[] } | { error: "required" | "invalid" } {
  const name = `f_${f.id}`;
  if (f.type === "checkboxes") {
    const picked = fd.getAll(name).map((x) => String(x)).filter((x) => f.options?.includes(x));
    if (f.required && !picked.length) return { error: "required" };
    return { value: picked };
  }
  const max = f.type === "textarea" ? 5000 : 300;
  const v = clean(fd.get(name), max);
  if (!v) return f.required ? { error: "required" } : { value: "" };
  const ok = {
    text: true,
    textarea: true,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
    phone: /^(\+?91[\s-]?)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, "")),
    number: /^-?\d+(\.\d+)?$/.test(v),
    date: /^\d{4}-\d{2}-\d{2}$/.test(v),
    url: /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v),
    select: !!f.options?.includes(v),
    radio: !!f.options?.includes(v),
    checkboxes: true,
  }[f.type];
  return ok ? { value: v } : { error: "invalid" };
}

export async function submitAppFormAction(_: FormResult | null, fd: FormData): Promise<FormResult> {
  if (fd.get("website")) return { ok: true, ref: "—" }; // honeypot: a bot filled the hidden box
  // Staff typing in a filled paper form: no rate limit, and late paper forms are taken after the form is turned off.
  const staff = fd.get("paper") === "1" ? await currentAdmin() : null;
  if (fd.get("paper") === "1" && (!staff || !can.seeApplicants(staff))) return { ok: false, error: "generic" };
  if (!staff && (await limited("appform", 8, 60 * 60 * 1000))) return { ok: false, error: "rate" };
  const slug = clean(fd.get("form"), 40);
  const form = await read((db) => db.appForms.find((x) => x.slug === slug));
  const open = (st?: AppForm["status"]) => st === "published" || (!!staff && st === "closed");
  if (!form || !open(form.status)) return { ok: false, error: "closed" };
  const answers: AppSubmission["answers"] = [];
  for (const f of form.fields) {
    const r = check(f, fd);
    if ("error" in r) return { ok: false, error: r.error, field: `f_${f.id}` };
    answers.push({ fieldId: f.id, label: f.label, type: f.type, value: r.value });
  }
  if (fd.get("consent") !== "on") return { ok: false, error: "consent", field: "consent" };
  return tx((db) => {
    const live = db.appForms.find((x) => x.id === form.id);
    if (!live || !open(live.status)) return { ok: false as const, error: "closed" as const };
    db.counters.submission = (db.counters.submission || 0) + 1;
    const refNo = `AF-${String(db.counters.submission).padStart(5, "0")}`;
    const t = now();
    db.appSubmissions.push({ id: newId(), formId: form.id, refNo, formTitle: live.title, answers, consentAt: t, source: staff ? "paper" : "online", enteredBy: staff?.name, status: "new", notes: [], createdAt: t, updatedAt: t });
    audit(db, { actor: staff?.email || "public", action: staff ? "appsubmission.paper" : "appsubmission.create", target: refNo, detail: live.title });
    return { ok: true as const, ref: refNo };
  });
}

/** Makes one box of the Join and Volunteer forms required or optional. */
export async function setJoinBox(box: string, required: boolean) {
  const u = await requireAdmin();
  if (!can.manageForms(u)) redirect("/admin");
  if (!isJoinBox(box) || typeof required !== "boolean") throw new Error("Unknown box");
  await tx((db) => {
    const others = (db.settings?.joinOptional || []).filter((b) => b !== box);
    db.settings = { ...db.settings, joinOptional: required ? others : [...others, box] };
    audit(db, { actor: u.email, action: "join.box", target: box, detail: required ? "required" : "optional" });
  });
}

/** Saves the order of the boxes on the Join and Volunteer forms. */
export async function saveJoinOrder(order: string[]) {
  const u = await requireAdmin();
  if (!can.manageForms(u)) redirect("/admin");
  if (!Array.isArray(order) || order.length !== defaultJoinOrder.length || !defaultJoinOrder.every((k) => order.includes(k))) throw new Error("Incomplete order");
  await tx((db) => {
    db.settings = { ...db.settings, joinOrder: joinOrder(order) };
    audit(db, { actor: u.email, action: "join.order", detail: order.join(", ") });
  });
}
