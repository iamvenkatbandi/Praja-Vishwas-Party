import { isWorkKind, type AnyWorkKind } from "@/content/work";
import { dutyKeys } from "@/lib/duties";
import { committeeNameTe, seatTe } from "@/lib/org-te";
import { mobileSchema } from "@/lib/validation";
import { dayOf, memberStanding, postStanding, postsOf, windowStart, workByMember } from "../activity";
import { can, inScope, requireAdmin } from "../auth";
import { audit, newId, now, read, tx, type DB, type Member, type WorkReport } from "../db";
import { limited } from "./public";

const s = (v: FormDataEntryValue | null, max = 200) => String(v || "").trim().slice(0, max);
/** Work can be reported for the last 60 days, and never for a day to come. */
const okDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= windowStart(61) && d <= dayOf(Date.now());

/** The first report, or the first look at the Activity page, starts the clock. */
export const startClock = (db: DB) => {
  db.settings.workSince ||= now();
};

export type WorkError = "rate" | "mobile" | "memberMatch" | "kind" | "date" | "already" | "many";
export type MyWork =
  | {
      ok: true;
      memberNo: string;
      mobile: string;
      days30: number;
      days90: number;
      posts: { en: string; te: string; days: number; target: number }[];
      items: { date: string; kind: AnyWorkKind; status: WorkReport["status"]; reason?: string }[];
      sent?: boolean;
      error?: WorkError;
      /** Changes after each report that was kept, so the form starts empty again. */
      reports: number;
    }
  | { ok: false; error: WorkError };

function myWork(db: DB, m: Member): Extract<MyWork, { ok: true }> {
  const items = workByMember(db).get(m.id) || [];
  const { days30, days90 } = memberStanding(db, m, items);
  const own = db.workReports.filter((r) => r.memberId === m.id);
  const from = windowStart(90);
  return {
    ok: true, memberNo: m.memberNo, mobile: m.mobile, days30, days90,
    posts: postsOf(db).filter((p) => p.memberId === m.id).map((p) => {
      const { days, target } = postStanding(db, p, items);
      const c = db.committees.find((x) => p.href.endsWith(x.id));
      const te = c ? `${seatTe(p.title)}, ${committeeNameTe(c, db.units.find((x) => x.id === c.unitId))}` : `${p.title}, ${p.body}`;
      return { en: `${p.title}, ${p.body}`, te, days, target };
    }),
    items: [
      ...items.map((i) => ({ date: i.date, kind: i.kind, status: "confirmed" as const })),
      ...own.filter((r) => r.status !== "confirmed" && r.date >= from).map((r) => ({ date: r.date, kind: r.kind, status: r.status, reason: r.reason })),
    ].sort((a, b) => b.date.localeCompare(a.date)),
    reports: own.length,
  };
}

/** A member's own work record. Needs the member number and the mobile together. With `kind`, also sends a report. */
export async function myWorkAction(_: MyWork | null, fd: FormData): Promise<MyWork> {
  if (await limited("mywork", 30, 15 * 60 * 1000)) return { ok: false, error: "rate" };
  const memberNo = s(fd.get("memberNo"), 30).toUpperCase();
  const mobile = mobileSchema.safeParse(s(fd.get("mobile"), 20));
  if (!mobile.success) return { ok: false, error: "mobile" };
  const find = (db: DB) => db.members.find((x) => x.memberNo === memberNo && x.mobile === mobile.data && x.status !== "rejected");
  if (!fd.has("kind"))
    return read((db) => {
      const m = find(db);
      return m ? myWork(db, m) : { ok: false, error: "memberMatch" };
    });
  const kind = s(fd.get("kind"), 20);
  const date = s(fd.get("date"), 10);
  return tx((db): MyWork => {
    const m = find(db);
    if (!m) return { ok: false, error: "memberMatch" };
    const fail = (error: WorkError) => ({ ...myWork(db, m), error });
    if (!isWorkKind(kind)) return fail("kind");
    if (!okDate(date)) return fail("date");
    const own = db.workReports.filter((r) => r.memberId === m.id);
    if (own.some((r) => r.kind === kind && r.date === date)) return fail("already");
    if (own.filter((r) => r.status === "waiting").length >= 20) return fail("many");
    startClock(db);
    db.workReports.push({ id: newId(), memberId: m.id, kind, date, place: s(fd.get("place"), 120) || undefined, note: s(fd.get("note"), 500) || undefined, source: "member", status: "waiting", createdAt: now() });
    audit(db, { actor: "public", action: "work.report", target: m.memberNo, detail: kind });
    return { ...myWork(db, m), sent: true };
  });
}

export type RecordResult = { error?: string; recorded?: number; already?: number; missing?: string[] } | null;

/** Records confirmed work for one or many members, for example everyone on an attendance sheet. */
export async function recordWork(_: RecordResult, fd: FormData): Promise<RecordResult> {
  const u = await requireAdmin();
  if (!can.seeActivity(u)) return { error: "Your role cannot record work." };
  const people = [...new Set(s(fd.get("people"), 20000).toUpperCase().split(/[\n,;]+/).map((x) => x.replace(/\s/g, "")).filter(Boolean))];
  const kind = s(fd.get("kind"), 20);
  const date = s(fd.get("date"), 10);
  if (!people.length) return { error: "Write at least one member number or mobile number." };
  if (people.length > 500) return { error: "At most 500 people at a time." };
  if (!isWorkKind(kind)) return { error: "Choose the kind of work." };
  if (!okDate(date)) return { error: "Choose a day in the last 60 days, not a future day." };
  return tx((db): RecordResult => {
    const event = db.events.find((e) => e.id === s(fd.get("eventId"), 60) && inScope(u, e));
    startClock(db);
    const t = now();
    const missing: string[] = [];
    let recorded = 0;
    let already = 0;
    for (const p of people) {
      const mobile = p.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
      const m = db.members.find((x) => x.memberNo === p || (!p.startsWith("PVP") && x.mobile === mobile));
      // Nobody records work for themselves; someone outside the area is not named.
      if (!m || m.status === "rejected" || !inScope(u, m) || m.id === u.memberId) {
        missing.push(p.slice(0, 30));
        continue;
      }
      const same = db.workReports.find((r) => r.memberId === m.id && r.kind === kind && r.date === date);
      if (same?.status === "confirmed") {
        already++;
        continue;
      }
      const done = { status: "confirmed" as const, reason: undefined, decidedBy: u.name, decidedAt: t };
      if (same) Object.assign(same, done, { eventId: event?.id ?? same.eventId });
      else db.workReports.push({ id: newId(), memberId: m.id, kind, date, place: s(fd.get("place"), 120) || undefined, note: s(fd.get("note"), 500) || undefined, eventId: event?.id, source: "team", createdAt: t, ...done });
      recorded++;
    }
    if (recorded) audit(db, { actor: u.email, action: "work.record", target: `${recorded} members`, detail: `${kind}, ${date}` });
    return { recorded, already, missing };
  });
}

/** Counts a report, or not. Also takes back one that was counted by mistake. */
export async function decideWork(fd: FormData) {
  const u = await requireAdmin();
  if (!can.seeActivity(u)) return;
  const id = s(fd.get("id"), 60);
  const status = s(fd.get("status"), 20);
  if (status !== "confirmed" && status !== "declined") return;
  await tx((db) => {
    const r = db.workReports.find((x) => x.id === id);
    const m = r && db.members.find((x) => x.id === r.memberId);
    if (!r || !m || !inScope(u, m) || m.id === u.memberId) return;
    r.status = status;
    r.reason = status === "declined" ? s(fd.get("reason"), 200) || undefined : undefined;
    r.decidedBy = u.name;
    r.decidedAt = now();
    audit(db, { actor: u.email, action: `work.${status}`, target: m.memberNo, detail: `${r.kind}, ${r.date}` });
  });
}

export async function saveWorkDays(fd: FormData) {
  const u = await requireAdmin();
  if (!can.manageActivity(u)) return;
  await tx((db) => {
    const days: Record<string, number> = {};
    for (const k of dutyKeys) {
      const n = Math.round(Number(fd.get(k)));
      if (n >= 1 && n <= 30) days[k] = n;
    }
    db.settings.workDays = { ...db.settings.workDays, ...days };
    audit(db, { actor: u.email, action: "work.expectations" });
  });
}

/** Joins a control-room account to that person's member record. An empty number removes the link. */
export async function linkStaffMember(_: { error?: string } | null, fd: FormData): Promise<{ error?: string } | null> {
  const u = await requireAdmin(["founder"]);
  const no = s(fd.get("memberNo"), 30).toUpperCase();
  return tx((db) => {
    const a = db.admins.find((x) => x.id === s(fd.get("id"), 60));
    if (!a) return { error: "That account does not exist." };
    const m = no ? db.members.find((x) => x.memberNo === no) : undefined;
    if (no && !m) return { error: "No member has that number." };
    if (m && db.admins.some((x) => x.id !== a.id && x.memberId === m.id)) return { error: "Another account already has that member." };
    a.memberId = m?.id;
    audit(db, { actor: u.email, action: "admin.link", target: a.email, detail: m?.memberNo || "removed" });
    return null;
  });
}
