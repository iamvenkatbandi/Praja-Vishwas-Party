import { headers } from "../http";
import { mobileSchema, memberSchema, applicationSchema, messageSchema, grievanceSchema } from "@/lib/validation";
import { sendOtp, verifyOtp, checkMobile, smsOn } from "../otp";
import { getSettings } from "../content";
import { foundingFormOpen, openRoleSlugs } from "../forms";
import { broughtInBy, memberByCode } from "../referrals";
import { tx, read, now, newId, referralCode, audit, type Member, type MemberKind, type GrievanceStatus } from "../db";
import { addVolunteerApp, fillVolunteerApps } from "../volunteers";

export type ErrorKey =
  | "generic" | "name" | "mobile" | "otp" | "otpFirst" | "age" | "state" | "district"
  | "epic" | "consent" | "duplicate" | "rate" | "statement" | "decl" | "message"
  | "grievance" | "category" | "notFound" | "closed" | "required" | "invalid" | "referral" | "memberMatch" | "email" | "contactWay";

const known: ErrorKey[] = ["name", "mobile", "otp", "otpFirst", "age", "state", "district", "epic", "consent", "statement", "decl", "message", "grievance", "category", "notFound", "email", "contactWay"];

function firstError(issues: { message: string; path: PropertyKey[] }[]): { error: ErrorKey; field?: string } {
  const i = issues[0];
  const msg = i?.message as ErrorKey;
  return { error: known.includes(msg) ? msg : "generic", field: i?.path?.[0]?.toString() };
}

// Simple per-IP limiter for form posts (in memory; use a shared store in production).
const hits = new Map<string, number[]>();
export async function limited(bucket: string, max: number, windowMs: number) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = `${bucket}:${ip}`;
  const t = Date.now();
  const list = (hits.get(key) || []).filter((x) => t - x < windowMs);
  list.push(t);
  hits.set(key, list);
  return list.length > max;
}

export async function requestOtpAction(rawMobile: string) {
  if (await limited("otp", 10, 15 * 60 * 1000)) return { ok: false as const, error: "rate" as ErrorKey };
  if (!smsOn()) return { ok: false as const, error: "generic" as ErrorKey };
  const parsed = mobileSchema.safeParse(rawMobile);
  if (!parsed.success) return { ok: false as const, error: "mobile" as ErrorKey };
  const r = await sendOtp(parsed.data);
  if (!r.ok) return { ok: false as const, error: r.error as ErrorKey };
  return { ok: true as const, demoCode: r.demoCode };
}

export async function verifyOtpAction(rawMobile: string, code: string) {
  const parsed = mobileSchema.safeParse(rawMobile);
  if (!parsed.success || !/^\d{6}$/.test(code)) return { ok: false as const, error: "otp" as ErrorKey };
  const token = await verifyOtp(parsed.data, code);
  if (!token) return { ok: false as const, error: "otp" as ErrorKey };
  return { ok: true as const, token };
}

export type FormResult =
  | { ok: true; ref: string; referral?: string; application?: string }
  | { ok: false; error: ErrorKey; field?: string };

function formToObject(fd: FormData) {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string") continue;
    if (k === "skills") {
      const list = (obj.skills as string[] | undefined) ?? [];
      list.push(v);
      obj.skills = list;
    } else obj[k] = v;
  }
  return obj;
}

export async function submitMemberAction(_: FormResult | null, fd: FormData): Promise<FormResult> {
  // Without SMS codes, fewer sign-ups are allowed from one connection.
  if (await limited("member", smsOn() ? 20 : 6, 60 * 60 * 1000)) return { ok: false, error: "rate" };
  const parsed = memberSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error.issues) };
  const v = parsed.data;
  if (v.kind === "founder" && !foundingFormOpen((await getSettings()).foundingFormOpen)) return { ok: false, error: "closed" };
  if (v.kind === "founder" && !v.epic) return { ok: false, error: "epic", field: "epic" };
  const mob = await checkMobile(v.mobile, v.token);
  if (!mob.ok) return { ok: false, error: "otpFirst", field: "mobile" };

  const kind = v.kind as MemberKind;
  return tx((db) => {
    const existing = db.members.find((m) => m.mobile === v.mobile);
    const t = now();
    const referrer = memberByCode(db.members, v.ref);
    const sent = { ...v, referredBy: referrer?.referralCode, updates: v.consentUpdates === "on" };
    if (kind === "volunteer") fillVolunteerApps(db); // so earlier volunteers keep the earlier numbers
    if (existing) {
      // A member who now wants to volunteer: keep the application for the team, and leave the member record
      // alone until a coordinator has confirmed the number and accepts it (acceptVolunteer).
      if (!mob.verified && kind === "volunteer" && !db.volunteerApps.some((a) => a.memberId === existing.id)) {
        const app = addVolunteerApp(db, sent, existing, t, false);
        audit(db, { actor: "public", action: "volunteer.apply", target: app.refNo });
        return { ok: true, ref: app.refNo, application: app.refNo };
      }
      // Without a code we can't tell it's the owner of the number: change nothing and reveal nothing.
      if (!mob.verified) {
        audit(db, { actor: "public", action: `${kind}.duplicate`, target: existing.memberNo });
        return { ok: false, error: "duplicate", field: "mobile" };
      }
      existing.mobileVerified = true;
      if (!existing.kind.includes(kind)) existing.kind.push(kind);
      if (kind === "founder" && !existing.founderStage) existing.founderStage = "registered";
      if (kind === "volunteer") {
        existing.skills = Array.from(new Set([...(existing.skills || []), ...(v.skills || [])]));
        existing.hours = v.hours || existing.hours;
      }
      if (!existing.epic && v.epic) existing.epic = v.epic;
      existing.updatedAt = t;
      const app = kind === "volunteer" ? addVolunteerApp(db, sent, existing, t, true) : undefined;
      audit(db, { actor: "public", action: `${kind}.update`, target: existing.memberNo });
      return { ok: true, ref: existing.memberNo, referral: existing.referralCode, application: app?.refNo };
    }
    // A mistyped code is pointed out, so the member who invited them is not left uncounted.
    if (v.ref && !referrer) return { ok: false, error: "referral", field: "ref" };
    db.counters.member += 1;
    const memberNo = `PVP-${v.state === "TG" ? "TG" : v.state === "AP" ? "AP" : "IN"}-${String(db.counters.member).padStart(6, "0")}`;
    let code = referralCode();
    while (db.members.some((m) => m.referralCode === code)) code = referralCode();
    const member: Member = {
      id: newId(),
      memberNo,
      kind: [kind],
      name: v.name,
      mobile: v.mobile,
      mobileVerified: mob.verified,
      email: v.email || undefined,
      dob: v.dob,
      gender: v.gender,
      state: v.state,
      district: v.district,
      constituency: v.constituency || undefined,
      village: v.village || undefined,
      epic: v.epic || undefined,
      language: v.language,
      occupation: v.occupation || undefined,
      skills: v.skills,
      hours: v.hours,
      referredBy: referrer?.referralCode,
      referralCode: code,
      consent: { membership: t, updates: v.consentUpdates === "on" ? t : null, publicListing: v.consentPublic === "on" ? t : null },
      status: "pending",
      founderStage: kind === "founder" ? "registered" : undefined,
      tags: [],
      notes: [],
      createdAt: t,
      updatedAt: t,
    };
    db.members.push(member);
    const app = kind === "volunteer" ? addVolunteerApp(db, sent, member, t, true) : undefined;
    audit(db, { actor: "public", action: `${kind}.create`, target: memberNo, detail: referrer && `referred by ${referrer.memberNo}` });
    return { ok: true, ref: memberNo, referral: code, application: app?.refNo };
  });
}

export async function submitApplicationAction(_: FormResult | null, fd: FormData): Promise<FormResult> {
  if (await limited("apply", smsOn() ? 10 : 4, 60 * 60 * 1000)) return { ok: false, error: "rate" };
  const parsed = applicationSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error.issues) };
  const v = parsed.data;
  if (!openRoleSlugs((await getSettings()).openRoles).includes(v.role)) return { ok: false, error: "closed" };
  const mob = await checkMobile(v.mobile, v.token);
  if (!mob.ok) return { ok: false, error: "otpFirst", field: "mobile" };
  return tx((db) => {
    db.counters.application += 1;
    const appNo = `APP-${String(db.counters.application).padStart(5, "0")}`;
    const t = now();
    db.applications.push({
      id: newId(),
      appNo,
      role: v.role,
      name: v.name,
      mobile: v.mobile,
      mobileVerified: mob.verified,
      email: v.email || undefined,
      state: v.state,
      district: v.district,
      epic: v.epic || undefined,
      occupation: v.occupation || undefined,
      experience: v.experience || undefined,
      statement: v.statement,
      profileUrl: v.profileUrl || undefined,
      videoUrl: v.videoUrl || undefined,
      declarations: { cases: true, party: true, truth: true },
      stage: "applied",
      scores: [],
      notes: [],
      createdAt: t,
      updatedAt: t,
    });
    audit(db, { actor: "public", action: "application.create", target: appNo, detail: v.role });
    return { ok: true, ref: appNo };
  });
}

export async function submitMessageAction(_: FormResult | null, fd: FormData): Promise<FormResult> {
  if (await limited("message", 10, 60 * 60 * 1000)) return { ok: false, error: "rate" };
  const parsed = messageSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error.issues) };
  const v = parsed.data;
  return tx((db) => {
    const id = newId();
    db.messages.unshift({ id, name: v.name, mobile: v.mobile || undefined, email: v.email || undefined, topic: v.topic, body: v.body, status: "new", createdAt: now() });
    return { ok: true, ref: id.slice(0, 8).toUpperCase() };
  });
}

export async function submitGrievanceAction(_: FormResult | null, fd: FormData): Promise<FormResult> {
  if (await limited("grievance", smsOn() ? 10 : 5, 60 * 60 * 1000)) return { ok: false, error: "rate" };
  const parsed = grievanceSchema.safeParse(formToObject(fd));
  if (!parsed.success) return { ok: false, ...firstError(parsed.error.issues) };
  const v = parsed.data;
  const mob = await checkMobile(v.mobile, v.token);
  if (!mob.ok) return { ok: false, error: "otpFirst", field: "mobile" };
  return tx((db) => {
    db.counters.grievance = (db.counters.grievance ?? 0) + 1;
    const ticketNo = `GRV-${String(db.counters.grievance).padStart(6, "0")}`;
    const t = now();
    db.grievances.push({
      id: newId(), ticketNo, name: v.name, mobile: v.mobile, mobileVerified: mob.verified, state: v.state, district: v.district,
      mandal: v.mandal || undefined, village: v.village || undefined, category: v.category, description: v.description,
      language: v.language, status: "new", notes: [], createdAt: t, updatedAt: t,
    });
    audit(db, { actor: "public", action: "grievance.create", target: ticketNo, detail: v.category });
    return { ok: true, ref: ticketNo };
  });
}

export type GrievanceLookup =
  | { ok: true; ticketNo: string; status: GrievanceStatus; category: string; district: string; publicUpdate?: string; createdAt: string; updatedAt: string }
  | { ok: false; error: ErrorKey };

export async function lookupGrievanceAction(_: GrievanceLookup | null, fd: FormData): Promise<GrievanceLookup> {
  if (await limited("grvlookup", 30, 15 * 60 * 1000)) return { ok: false, error: "rate" };
  const ticket = String(fd.get("ticket") || "").trim().toUpperCase().replace(/^(GRV)?-?/, "GRV-");
  const m = mobileSchema.safeParse(String(fd.get("mobile") || ""));
  if (!m.success) return { ok: false, error: "mobile" };
  const g = await read((db) => db.grievances.find((x) => x.ticketNo === ticket && x.mobile === m.data));
  if (!g) return { ok: false, error: "notFound" };
  return { ok: true, ticketNo: g.ticketNo, status: g.status, category: g.category, district: g.district, publicUpdate: g.publicUpdate, createdAt: g.createdAt, updatedAt: g.updatedAt };
}

export type ReferralLookup =
  | { ok: true; code: string; joined: number; verified: number }
  | { ok: false; error: ErrorKey };

/** A member's own link and counts. Needs the member number and the mobile together, and never names anyone. */
export async function lookupReferralAction(_: ReferralLookup | null, fd: FormData): Promise<ReferralLookup> {
  if (await limited("referral", 10, 15 * 60 * 1000)) return { ok: false, error: "rate" };
  const memberNo = String(fd.get("memberNo") || "").trim().toUpperCase().slice(0, 30);
  const mobile = mobileSchema.safeParse(String(fd.get("mobile") || ""));
  if (!mobile.success) return { ok: false, error: "mobile" };
  return read((db): ReferralLookup => {
    const m = db.members.find((x) => x.memberNo === memberNo && x.mobile === mobile.data && x.status !== "rejected");
    if (!m) return { ok: false, error: "memberMatch" };
    const people = broughtInBy(db.members, m);
    return { ok: true, code: m.referralCode, joined: people.length, verified: people.filter((x) => x.status === "verified").length };
  });
}
