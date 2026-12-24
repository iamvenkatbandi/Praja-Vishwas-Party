import { autoKinds, type AnyWorkKind } from "@/content/work";
import { countsFor, duties, dutyOf, type DutyKey, type MemberLevel, type PostLevel } from "@/lib/duties";
import { unitLabels } from "@/lib/org-labels";
import { inScope } from "./auth";
import type { AdminUser, DB, Member, WorkReport } from "./db";

/*
 * Works out how active people are. The measure is days: the number of different days on which a person did
 * confirmed party work. Ten entries on one day are one day, so the number cannot be pushed up by reporting more.
 */

const DAY = 864e5;
/** The calendar day in India of a moment. */
export const dayOf = (iso: string | number) => new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
/** The first day of a window of n days that ends today. */
export const windowStart = (n: number) => dayOf(Date.now() - (n - 1) * DAY);

export interface WorkItem {
  date: string;
  kind: AnyWorkKind;
  text?: string;
  /** Set for reports, which can be taken back; missing for work the system counted by itself. */
  report?: WorkReport;
}

/** Audit entries that are only looking, signing in or managing accounts, not work. */
const notWork = /(^admin\.|\.(view|seed|pdf|export)$)/;

/** All confirmed work of the last 90 days, by member id. */
export function workByMember(db: DB): Map<string, WorkItem[]> {
  const from = windowStart(90);
  const out = new Map<string, WorkItem[]>();
  const add = (id: string, item: WorkItem) => {
    if (item.date < from) return;
    const list = out.get(id);
    if (list) list.push(item);
    else out.set(id, [item]);
  };
  const events = new Map(db.events.map((e) => [e.id, e.title.en]));
  for (const r of db.workReports) if (r.status === "confirmed") add(r.memberId, { date: r.date, kind: r.kind, text: [r.eventId && events.get(r.eventId), r.place, r.note].filter(Boolean).join(" · "), report: r });
  for (const t of db.tasks) if (t.status === "done") add(t.memberId, { date: dayOf(t.updatedAt), kind: "task", text: t.title });
  const codes = new Map(db.members.map((m) => [m.referralCode, m.id]));
  for (const m of db.members) {
    const by = m.referredBy && m.status === "verified" ? codes.get(m.referredBy) : undefined;
    if (by && by !== m.id) add(by, { date: dayOf(m.createdAt), kind: "referral" });
  }
  const staff = new Map(db.admins.filter((a) => a.memberId).map((a) => [a.email, a.memberId!]));
  const seen = new Set<string>();
  if (staff.size)
    for (const e of db.audit) {
      const id = staff.get(e.actor);
      if (!id || notWork.test(e.action)) continue;
      const date = dayOf(e.at);
      if (seen.has(id + date)) continue;
      seen.add(id + date);
      add(id, { date, kind: "desk" });
    }
  for (const list of out.values()) list.sort((a, b) => b.date.localeCompare(a.date));
  return out;
}

/** Work by control-room staff from the audit log: days and kinds of action in the last 30 days. */
export function deskWork(db: DB, email: string) {
  const from = windowStart(30);
  const days = new Set<string>();
  const areas = new Map<string, number>();
  let lastSignIn: string | undefined;
  for (const e of db.audit) {
    if (e.actor !== email) continue;
    if (e.action === "admin.login") lastSignIn ||= e.at;
    if (notWork.test(e.action) || dayOf(e.at) < from) continue;
    days.add(dayOf(e.at));
    const area = e.action.split(".")[0];
    areas.set(area, (areas.get(area) || 0) + 1);
  }
  return { days: days.size, lastSignIn, areas: [...areas.entries()].sort((a, b) => b[1] - a[1]) };
}

export const daysIn = (items: WorkItem[] = [], n: number) => {
  const from = windowStart(n);
  return new Set(items.filter((i) => i.date >= from).map((i) => i.date)).size;
};

export interface Post {
  memberId?: string;
  name: string;
  title: string;
  body: string;
  duty: DutyKey;
  since?: string;
  href: string;
  state?: string;
  district?: string;
}

/** Every filled seat in the Party chart, and every area in-charge. */
export function postsOf(db: DB): Post[] {
  const units = new Map(db.units.map((x) => [x.id, x]));
  const letters = new Map(db.letters.map((l) => [l.id, l.createdAt]));
  const seats = db.committees.flatMap((c) =>
    c.seats
      .filter((s) => s.name)
      .map((s) => ({
        memberId: s.memberId, name: s.name!, title: s.title, body: c.name,
        duty: dutyOf(s.title, c, c.unitId ? units.get(c.unitId)?.type : undefined),
        since: s.since || (s.letterId && letters.get(s.letterId)) || undefined,
        href: `/admin/organisation/committees/${c.id}`, state: c.state, district: c.district,
      })),
  );
  const incharges = db.units
    .filter((x) => x.inchargeMemberId)
    .map((x) => ({
      memberId: x.inchargeMemberId, name: x.inchargeName || "", title: `${unitLabels[x.type]} in-charge`, body: x.name,
      duty: (x.type === "booth" || x.type === "village" ? "field" : "organiser") as DutyKey,
      since: x.inchargeSince, href: `/admin/organisation?unit=${x.id}`, state: x.state, district: x.district,
    }));
  return [...seats, ...incharges];
}

export const targetDays = (db: DB, duty: DutyKey) => db.settings?.workDays?.[duty] ?? duties[duty].days;

/** Under 30 days since the later of these dates: too early to call anyone quiet. */
const early = (...starts: (string | undefined)[]) => {
  const latest = starts.filter(Boolean).sort().at(-1);
  return !latest || dayOf(latest) > windowStart(30);
};

/** Days of work that belongs to this post in the last 30 days, against what the post is expected to do. */
export function postStanding(db: DB, post: Post, items: WorkItem[] = []) {
  const days = daysIn(items.filter((i) => countsFor(post.duty, i.kind)), 30);
  const target = targetDays(db, post.duty);
  const level: PostLevel = days >= target ? "on_track" : early(post.since, db.settings?.workSince) ? "new" : days ? "some" : "quiet";
  return { days, target, level };
}

export function memberStanding(db: DB, m: Member, items: WorkItem[] = []) {
  const days30 = daysIn(items, 30);
  const days90 = daysIn(items, 90);
  const level: MemberLevel = days30 ? "active" : days90 ? "earlier" : early(m.createdAt, db.settings?.workSince) ? "new" : "quiet";
  return { days30, days90, last: items[0]?.date, level };
}

/** Reports this person may decide: from their own area, and never their own. */
export function waitingFor(u: AdminUser, db: DB) {
  const members = new Map(db.members.map((m) => [m.id, m]));
  return db.workReports.flatMap((r) => {
    const m = r.status === "waiting" ? members.get(r.memberId) : undefined;
    return m && m.id !== u.memberId && inScope(u, m) ? [{ r, m }] : [];
  });
}

export const isAuto = (k: AnyWorkKind) => Object.hasOwn(autoKinds, k);
