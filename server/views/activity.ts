import { duties, dutyKeys, type DutyKey } from "@/lib/duties";
import { startClock } from "../actions/activity";
import { daysIn, deskWork, isAuto, memberStanding, postStanding, postsOf, targetDays, waitingFor, workByMember, type WorkItem } from "../activity";
import { can, inScope, requireAdmin, roleLabels } from "../auth";
import { read, tx } from "../db";
import { notFound, redirect } from "../http";

/* How active people are: people in posts, all members, reports to confirm, and the control-room team. */

const PAGE = 50;
const tabs = ["posts", "members", "confirm", "record", "staff", "rules"] as const;

/** What someone did in the last 30 days, most frequent first: [kind, times]. */
function kindsOf(items: WorkItem[] = []) {
  const n = new Map<WorkItem["kind"], number>();
  for (const i of items) n.set(i.kind, (n.get(i.kind) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
}

export const activityViews = {
  "admin.activity": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeActivity(u)) redirect("/admin");
    if (!(await read((db) => db.settings?.workSince))) await tx(startClock);
    const search = (q.get("q") || "").trim().toLowerCase();
    const level = q.get("level") || "";
    const page = Math.max(1, Number(q.get("page")) || 1);
    const asked = tabs.find((t) => t === q.get("tab")) || "posts";
    const tab = asked === "staff" && !can.manageActivity(u) ? "posts" : asked;
    return read((db) => {
      const base = { tab, since: db.settings.workSince, waiting: waitingFor(u, db).length, canManage: can.manageActivity(u) };
      const cut = <T>(list: T[]) => ({ rows: list.slice((page - 1) * PAGE, page * PAGE), total: list.length, page, pages: Math.max(1, Math.ceil(list.length / PAGE)) });

      if (tab === "posts") {
        const work = workByMember(db);
        const members = new Map(db.members.filter((m) => inScope(u, m)).map((m) => [m.id, m]));
        const duty = (q.get("duty") || "") as DutyKey | "";
        const posts = postsOf(db);
        const all = posts.flatMap((p) => {
          const m = p.memberId ? members.get(p.memberId) : undefined;
          if (!m) return [];
          const items = work.get(m.id);
          return [{
            id: m.id, name: m.name, memberNo: m.memberNo, district: m.district, mobile: m.mobile, language: m.language,
            title: p.title, body: p.body, href: p.href, duty: p.duty, last: items?.[0]?.date, ...postStanding(db, p, items),
          }];
        });
        const list = all
          .filter((r) => (!level || r.level === level) && (!duty || r.duty === duty) && (!search || [r.name, r.memberNo, r.title, r.body, r.district].some((x) => x.toLowerCase().includes(search))))
          .sort((a, b) => b.days / b.target - a.days / a.target || a.name.localeCompare(b.name));
        const count = (l: string) => all.filter((r) => r.level === l).length;
        return {
          ...base,
          posts: {
            ...cut(list),
            stats: { all: all.length, on_track: count("on_track"), some: count("some"), quiet: count("quiet"), new: count("new") },
            // People written in a seat by name only: there is no member record to count work for.
            unlinked: posts.filter((p) => !p.memberId && (p.state ? inScope(u, { state: p.state, district: p.district }) : u.role === "founder")).map((p) => ({ name: p.name, title: p.title, body: p.body, href: p.href })),
          },
        };
      }

      if (tab === "members") {
        const work = workByMember(db);
        const all = db.members
          .filter((m) => inScope(u, m) && m.status !== "rejected")
          .map((m) => {
            const items = work.get(m.id);
            return { id: m.id, name: m.name, memberNo: m.memberNo, district: m.district, status: m.status, volunteer: m.kind.includes("volunteer"), village: m.village || "", kinds: kindsOf(items), ...memberStanding(db, m, items) };
          });
        const district = q.get("district") || "";
        const list = all
          .filter((r) => (!level || r.level === level) && (!district || r.district === district) && (!search || [r.name, r.memberNo, r.village].some((x) => x.toLowerCase().includes(search))))
          .sort((a, b) => b.days30 - a.days30 || b.days90 - a.days90 || a.name.localeCompare(b.name));
        const count = (l: string) => all.filter((r) => r.level === l).length;
        return { ...base, members: { ...cut(list), districts: [...new Set(all.map((r) => r.district))].sort(), stats: { all: all.length, active: count("active"), earlier: count("earlier"), quiet: count("quiet"), new: count("new") } } };
      }

      if (tab === "confirm")
        return {
          ...base,
          confirm: waitingFor(u, db)
            .sort((a, b) => a.r.createdAt.localeCompare(b.r.createdAt))
            .slice(0, 100)
            .map(({ r, m }) => ({ id: r.id, kind: r.kind, date: r.date, place: r.place, note: r.note, sentAt: r.createdAt, member: { id: m.id, name: m.name, memberNo: m.memberNo, district: m.district, mobile: m.mobile } })),
        };

      if (tab === "record")
        return {
          ...base,
          events: db.events
            .filter((e) => inScope(u, e) && e.status !== "cancelled" && new Date(e.startsAt).getTime() <= Date.now() && new Date(e.startsAt).getTime() > Date.now() - 60 * 864e5)
            .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
            .map((e) => ({ id: e.id, title: e.title.en, startsAt: e.startsAt, venue: e.venue })),
        };

      if (tab === "staff")
        return {
          ...base,
          staff: db.admins.filter((a) => a.active).map((a) => {
            const m = a.memberId ? db.members.find((x) => x.id === a.memberId) : undefined;
            return { id: a.id, name: a.name, role: roleLabels[a.role], area: a.scopeConstituency || a.scopeDistrict || a.scopeZone || a.scopeState || "All", member: m && { id: m.id, memberNo: m.memberNo }, ...deskWork(db, a.email) };
          }).sort((a, b) => b.days - a.days),
        };

      return { ...base, rules: dutyKeys.map((key) => ({ key, name: duties[key].name, who: duties[key].who, kinds: duties[key].kinds, days: targetDays(db, key), suggested: duties[key].days })) };
    });
  },

  /** One member's party work, for the card on the member page. */
  "admin.memberWork": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeActivity(u)) redirect("/admin");
    return read((db) => {
      const m = db.members.find((x) => x.id === q.get("id"));
      if (!m || !inScope(u, m)) notFound();
      const items = workByMember(db).get(m.id) || [];
      return {
        ...memberStanding(db, m, items),
        own: m.id === u.memberId,
        posts: postsOf(db).filter((p) => p.memberId === m.id).map((p) => ({ title: p.title, body: p.body, href: p.href, ...postStanding(db, p, items) })),
        waiting: db.workReports.filter((r) => r.memberId === m.id && r.status === "waiting").length,
        weeks: Array.from({ length: 12 }, (_, i) => daysIn(items, (12 - i) * 7) - daysIn(items, (11 - i) * 7)),
        items: items.slice(0, 40).map((i) => ({ date: i.date, kind: i.kind, text: i.text, reportId: isAuto(i.kind) ? undefined : i.report?.id, by: i.report?.decidedBy })),
      };
    });
  },
};
