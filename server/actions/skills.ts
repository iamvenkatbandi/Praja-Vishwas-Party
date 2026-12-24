import { z } from "zod";
import { redirect } from "../http";
import { tx, audit, now, newId, type AdminUser, type DB, type SkillsProfile } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { checkMobile } from "../otp";
import { mobileSchema, placeSchema } from "@/lib/validation";
import { skillsText } from "@/content/skills";
import en from "@/content/en";
import { limited, type ErrorKey, type FormResult } from "./public";

/* The skills and experience form that leaders, members and karyakartas fill in, and the team's work on it. */

const t = skillsText.en;
const text = (max: number) => z.string().trim().max(max, "invalid").optional().transform((s) => s || undefined);
/** One choice from a list. Its error key is shown under the question. */
const one = (list: Record<string, string>) => z.string().default("").refine((s) => Object.hasOwn(list, s), "required");
const maybeOne = (list: Record<string, string>) => z.string().default("").refine((s) => !s || Object.hasOwn(list, s), "invalid").transform((s) => s || undefined);
/** Any number of choices from a list. Unknown ones are dropped. */
const many = (list: Record<string, string>) => z.array(z.string()).transform((v) => [...new Set(v)].filter((k) => Object.hasOwn(list, k)));

// In the order of the page, so the first error is the topmost one.
const schema = z.object({
  group: one(t.groups).transform((s) => s as SkillsProfile["group"]),
  name: z.string().default("").transform((s) => s.trim()).refine((s) => s.length >= 2 && s.length <= 120, "name"),
  mobile: z.string().default("").pipe(mobileSchema),
  token: z.string().max(100).optional(),
  typedMemberNo: text(20).transform((s) => s?.toUpperCase()),
  age: one(t.ages),
  email: z.string().trim().default("").refine((s) => !s || (s.length <= 160 && z.email().safeParse(s).success), "email").transform((s) => s || undefined),
  state: z.string().default(""),
  district: z.string().trim().max(80, "district").default(""),
  constituency: text(120),
  mandal: text(120),
  village: text(120),
  position: text(160),
  education: maybeOne(t.educations),
  occupation: text(120),
  languages: many(t.languageList),
  skills: many(t.skillList),
  otherSkills: text(300),
  interests: many(t.interestList),
  years: one(t.yearsList),
  areas: many(t.areaList),
  details: text(3000),
  abilities: many(t.abilityList),
  hours: one(en.forms.hoursList),
});
const lists = ["languages", "skills", "interests", "areas", "abilities"];
const order = Object.keys(schema.shape);

function readForm(fd: FormData) {
  const raw: Record<string, unknown> = {};
  for (const k of order) raw[k] = lists.includes(k) ? fd.getAll(k).map(String) : (fd.get(k) ?? undefined);
  const parsed = schema.safeParse(raw);
  const errors: { field: string; error: string }[] = parsed.success ? [] : parsed.error.issues.map((i) => ({ field: String(i.path[0]), error: i.message }));
  const place = placeSchema.safeParse({ state: raw.state ?? "", district: raw.district ?? "" });
  if (!place.success) errors.push(...place.error.issues.map((i) => ({ field: String(i.path[0]), error: i.message })));
  if (!(raw.skills as string[]).length && !String(raw.otherSkills ?? "").trim()) errors.push({ field: "skills", error: "required" });
  errors.sort((a, b) => order.indexOf(a.field) - order.indexOf(b.field));
  return parsed.success && !errors.length ? { ok: true as const, v: parsed.data } : { ok: false as const, field: errors[0].field, error: errors[0].error as ErrorKey };
}

export async function submitSkillsAction(_: FormResult | null, fd: FormData): Promise<FormResult> {
  if (fd.get("website")) return { ok: true, ref: "—" }; // honeypot: a bot filled the hidden box
  // Generous, because a whole meeting may fill it in on one connection.
  if (await limited("skills", 60, 60 * 60 * 1000)) return { ok: false, error: "rate" };
  const form = readForm(fd);
  if (!form.ok) return { ok: false, error: form.error, field: form.field };
  if (fd.get("consent") !== "on") return { ok: false, error: "consent", field: "consent" };
  const { token, ...v } = form.v;
  const mob = await checkMobile(v.mobile, token);
  if (!mob.ok) return { ok: false, error: "otpFirst", field: "mobile" };
  return tx((db) => {
    // Linked by itself only when the number was proved by a code, or the membership number and mobile both match.
    // Otherwise the answer is the same, so nobody can find out here whose number is a member's.
    const member = db.members.find((m) => m.mobile === v.mobile && m.status !== "rejected" && (mob.verified || m.memberNo === v.typedMemberNo));
    db.counters.skills = (db.counters.skills || 0) + 1;
    const at = now();
    const p: SkillsProfile = {
      ...v,
      id: newId(),
      refNo: `SKL-${String(db.counters.skills).padStart(5, "0")}`,
      mobileVerified: mob.verified,
      memberId: member?.id,
      consentAt: at,
      updates: fd.get("consentUpdates") === "on",
      status: "new",
      notes: [],
      createdAt: at,
      updatedAt: at,
    };
    db.skillsProfiles.push(p);
    audit(db, { actor: "public", action: "skills.create", target: p.refNo });
    return { ok: true as const, ref: p.refNo };
  });
}

/* ---------- Control room: each person can only change the forms of their own area ---------- */

async function change(fd: FormData, fn: (db: DB, p: SkillsProfile, u: AdminUser) => void) {
  const u = await requireAdmin();
  if (!can.seeSkills(u)) return;
  const id = String(fd.get("id") || "").slice(0, 60);
  await tx((db) => {
    const p = db.skillsProfiles.find((x) => x.id === id);
    if (!p || !inScope(u, p)) return;
    fn(db, p, u);
    p.updatedAt = now();
  });
}

export async function setSkillsStatus(fd: FormData) {
  const status = fd.get("status");
  if (status !== "new" && status !== "reviewed") return;
  await change(fd, (db, p, u) => {
    p.status = status;
    audit(db, { actor: u.email, action: `skills.${status}`, target: p.refNo });
  });
}

export async function addSkillsNote(fd: FormData) {
  const note = String(fd.get("note") || "").trim().slice(0, 2000);
  if (!note) return;
  await change(fd, (db, p, u) => {
    p.notes.unshift({ at: now(), by: u.name, text: note });
    audit(db, { actor: u.email, action: "skills.note", target: p.refNo });
  });
}

/** Joins a form to the member with the same mobile number, once the team has confirmed it is them; or undoes it. */
export async function linkSkillsMember(fd: FormData) {
  await change(fd, (db, p, u) => {
    if (fd.get("unlink")) {
      p.memberId = undefined;
      audit(db, { actor: u.email, action: "skills.unlink", target: p.refNo });
      return;
    }
    const m = db.members.find((x) => x.mobile === p.mobile);
    if (!m || !inScope(u, m)) return;
    p.memberId = m.id;
    audit(db, { actor: u.email, action: "skills.link", target: p.refNo, detail: m.memberNo });
  });
}

/** Deletes a form for good, for example when the person asks for it. */
export async function deleteSkillsProfile(fd: FormData) {
  const u = await requireAdmin();
  if (!can.deleteSkills(u)) return;
  const id = String(fd.get("id") || "");
  await tx((db) => {
    const p = db.skillsProfiles.find((x) => x.id === id);
    if (!p) return;
    db.skillsProfiles = db.skillsProfiles.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "skills.delete", target: p.refNo });
  });
  redirect("/admin/skills");
}
