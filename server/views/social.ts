import { can, requireAdmin } from "../auth";
import { read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { getRecord, listElections, listPlaces, listPosts, listRecords, listShares, moreOn, localCounts, localsOn, shareCounts, socialOn, type PostHead } from "../social";
import { approves, desksOf, isConstituency, isDraft, keepsAccounts, ownPlace, placeInArea, placeKey, postsFor, reaches, seesPost, type SocialPlace } from "@/lib/social";
import { electionsOf, heldBy, localKey, localName, reachesLocal, votingEnds } from "@/lib/social-local";
import { answersFor } from "@/lib/social-more";
import { addDays, dayIST, mondayOf } from "@/lib/legal";
import { phoneOf } from "./legal";

/* Data for the Social Media Wing's work page. Who sees which post and place is decided in src/lib/social.ts. */

export async function open(): Promise<AdminUser> {
  const u = await requireAdmin();
  if (!can.social(u)) redirect(can.seeOrg(u) ? "/admin/social-media-wing/map" : "/admin");
  return u;
}

/** The people with a login for a constituency, so that the coordinator can call them. */
export const leadsOf = (db: DB) => {
  const out = new Map<string, { name: string; mobile?: string }[]>();
  for (const a of db.admins) {
    const key = a.active && ownPlace(a);
    if (key) out.set(key, [...(out.get(key) ?? []), { name: a.name, mobile: phoneOf(db, a) }]);
  }
  return out;
};
const area = (x: SocialPlace) => ({ id: x.id, state: x.state, district: x.district, constituency: x.constituency });
export const byName = (a: SocialPlace, b: SocialPlace) => a.state.localeCompare(b.state) || (a.district ?? "").localeCompare(b.district ?? "") || (a.constituency ?? "").localeCompare(b.constituency ?? "");
/** The start of the keys of the constituencies a person sees. */
const areasOf = (u: AdminUser) => (u.scopeState ? [u.scopeDistrict ? `${u.scopeState}/${u.scopeDistrict}/` : `${u.scopeState}/`] : ["AP/", "TG/"]);

const head = (p: PostHead) => {
  const { id, postNo, from, title, day, time, platforms, status, backReason, stopReason, toPlaces, toStates, pictures, approvedAt } = p;
  return { id, postNo, from, title, day, time, platforms, status, backReason, stopReason, toPlaces, toStates, approvedAt, picture: pictures[0]?.id };
};

export const socialViews = {
  /** Every post and place this person may see. Today, Calendar, Posts and Accounts are made from it. */
  "admin.socialdesk": async () => {
    const u = await open();
    const on = await socialOn();
    const own = ownPlace(u);
    const kind = own ? ("place" as const) : u.role === "social_district" ? ("district" as const) : ("team" as const);
    const posts = on ? (await listPosts()).filter((p) => seesPost(u, p)).sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? "99").localeCompare(b.time ?? "99")) : [];
    const places = on ? (await listPlaces()).filter((x) => placeInArea(u, x.id)).sort(byName) : [];
    const counts = on && !own ? await shareCounts(areasOf(u)) : {};
    // The places this person posts for every day: their own constituency, or the accounts of their own teams.
    const mine = own ? [own] : desksOf(u);
    const shares = on ? (await Promise.all(mine.map((place) => listShares({ place })))).flat() : [];
    const stopped = posts.filter((p) => p.status === "stopped").map((p) => p.id);
    const stillUp = on && stopped.length ? (await listShares({ postIds: stopped })).filter((x) => Object.keys(x.links).length && !x.downAt && (x.place === "main" ? desksOf(u).includes("main") : placeInArea(u, x.place))) : [];
    // The same for the mandals and villages, whose own page tells them too.
    const upBy = on && stopped.length && (await localsOn()) ? (await listShares({ postIds: stopped })).filter((x) => x.place.startsWith("local:") && Object.keys(x.links).length && !x.downAt) : [];
    const upLocals = upBy.length ? (await listRecords("local", "id", upBy.map((x) => x.place.slice(6)))).filter((x) => placeInArea(u, x.place)) : [];
    const elections = on ? await listElections() : [];
    // Local news, comments and the weekly numbers, once their database step is done.
    const more = on && (await moreOn());
    const teams: string[] = desksOf(u);
    const heads: string[] = approves(u);
    const week = mondayOf(dayIST());
    const [news, replies, numbers] = more
      ? await Promise.all([teams.length ? listRecords("news", "status", ["new"]) : [], listRecords("reply", "status", ["open", "check", "ready"]), listRecords("numbers", "week", [week, addDays(week, -7)])])
      : [[], [], []];
    const numbersFor = (place: string) => numbers.filter((n) => n.place === place).map(({ week, accounts, by }) => ({ week, accounts, by }));
    return read((db) => {
      const leads = leadsOf(db);
      return {
        on,
        more,
        week,
        waiting: {
          news: news.filter((n) => teams.includes(answersFor(n.place))).length,
          open: replies.filter((r) => r.status === "open" && teams.includes(answersFor(r.place))).length,
          check: replies.filter((r) => r.status === "check" && heads.includes(answersFor(r.place))).length,
          ready: replies.filter((r) => r.status === "ready" && (r.place === own || teams.includes(r.place))).length,
        },
        mainNumbers: teams.includes("main") ? numbersFor("main") : null,
        kind,
        own,
        mine,
        desks: desksOf(u),
        approves: approves(u),
        posts: posts.map(head),
        /** How many constituencies in this person's area posted each post. */
        counts,
        /** What this person's own places did: the apps with a link, by post and place. */
        done: shares.filter((x) => Object.keys(x.links).length).map((x) => ({ postId: x.postId, place: x.place, apps: Object.keys(x.links).length, down: !!x.downAt })),
        stillUp: stillUp.map((x) => ({ postId: x.postId, place: x.place })),
        stillUpLocals: upLocals.flatMap((x) => upBy.filter((y) => y.place === localKey(x.id)).map((y) => ({ postId: y.postId, name: localName(x), person: x.person }))),
        /** Places that may not post now, because voting ends within two days. */
        held: [...mine, ...places.map((x) => x.id)].filter((key) => heldBy(elections, key)),
        places: places.map((x) => ({ ...area(x), accounts: x.accounts, canKeep: keepsAccounts(u, x.id), mayCount: keepsAccounts(u, x.id) || postsFor(u, x.id), numbers: numbersFor(x.id), leads: own ? [] : leads.get(x.id) ?? [] })),
        canDelete: u.role === "founder" || u.role === "social_lead",
      };
    });
  },

  /** One post. `place` opens it as that place sees it. */
  "admin.socialpost": async (q: URLSearchParams) => {
    const u = await open();
    const p = (await socialOn()) ? await getRecord("post", q.get("id") ?? "") : null;
    if (!p || !seesPost(u, p)) notFound();
    const mine = desksOf(u).includes(p.from);
    const own = ownPlace(u);
    const [all, shares] = await Promise.all([listPlaces(), listShares({ postId: p.id })]);
    // A state's team can post before anyone has added the state's accounts to the list.
    const known: SocialPlace[] = [...all];
    for (const key of [p.from, ...(p.from === "main" ? p.toStates : [])]) if (key !== "main" && !known.some((x) => x.id === key)) known.push({ id: placeKey(key), state: key, accounts: {}, updatedAt: "" });
    const places = known.filter((x) => reaches(p, x.id) && placeInArea(u, x.id)).sort(byName);
    // The mandals and villages that posted it, and how many it was meant for.
    const withLocals = !!p.toLocals && (await localsOn());
    const byLocal = withLocals ? shares.filter((x) => x.place.startsWith("local:") && Object.keys(x.links).length) : [];
    const [locals, counts, elections] = await Promise.all([
      byLocal.length ? listRecords("local", "id", byLocal.map((x) => x.place.slice(6))) : [],
      withLocals ? localCounts("9") : [],
      listElections(),
    ]);
    const { log, stopReason, backReason, ...rest } = p;
    return read((db) => {
      const leads = leadsOf(db);
      const row = (key: string, x?: SocialPlace) => {
        const held = heldBy(elections, key);
        const share = shares.find((y) => y.place === key);
        return { id: key, state: x?.state, district: x?.district, constituency: x?.constituency, accounts: x?.accounts ?? {}, line: share?.line, links: share?.links ?? {}, down: !!share?.downAt, heldUntil: held && votingEnds(held), canPost: !!p.approvedAt && postsFor(u, key), leads: own ? [] : leads.get(key) ?? [] };
      };
      return {
        p: { ...rest, stopReason, backReason: mine ? backReason : undefined },
        log: mine ? log : [],
        mine,
        canApprove: approves(u).includes(p.from),
        canEdit: mine && isDraft(p),
        own,
        places: [...(p.from === "main" && desksOf(u).includes("main") ? [row("main")] : []), ...places.map((x) => row(x.id, x))],
        total: places.filter((x) => isConstituency(x.id)).length,
        locals: withLocals ? {
          total: counts.filter((c) => reachesLocal(p, c.place) && placeInArea(u, c.place)).reduce((n, c) => n + c.linked, 0),
          posted: locals.filter((x) => placeInArea(u, x.place)).map((x) => {
            const y = byLocal.find((z) => z.place === localKey(x.id))!;
            return { id: x.id, name: localName(x), mandal: x.village ? x.mandal : undefined, constituency: places.find((z) => z.id === x.place)?.constituency, line: y.line, links: y.links, down: !!y.downAt, keeps: keepsAccounts(u, x.place) };
          }).sort((a, b) => a.name.localeCompare(b.name)),
        } : null,
        elections: electionsOf(elections, p).map(({ id, name, day, end }) => ({ id, name, day, end })),
      };
    });
  },
};
