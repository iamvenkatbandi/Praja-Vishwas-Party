import { read } from "../db";
import { getRecord, listElections, listPlaces, listPosts, listRecords, listShares, localCounts, localsOn, type ShareRow } from "../social";
import { can, requireAdmin } from "../auth";
import { appsFor, heldBy, inWeek, keepsLocals, localKey, reachesLocal, setsElection, stageOf, votingEnds, type SocialLocal } from "@/lib/social-local";
import { isConstituency, ownPlace, placeInArea, type StateKey } from "@/lib/social";
import { dayIST } from "@/lib/legal";
import { byName, leadsOf, open } from "./social";

/* Data for mandals and villages, for election time, and for the phone page that needs no login. */

export const socialLocalViews = {
  /** How far each constituency is with its mandals and villages, and the list of one of them. */
  "admin.sociallocals": async (q: URLSearchParams) => {
    const u = await open();
    const on = await localsOn();
    const own = ownPlace(u);
    const week = new Date(Date.now() - 7 * 864e5).toISOString();
    const [all, counts] = on ? await Promise.all([listPlaces(), own ? [] : localCounts(week)]) : [[], []];
    const places = all.filter((x) => isConstituency(x.id) && placeInArea(u, x.id)).sort(byName);
    const at = places.find((x) => x.id === (own ?? q.get("place")));
    const list = at ? await listRecords("local", "place", [at.id]) : [];
    const keeps = !!at && keepsLocals(u, at.id);
    return read((db) => {
      const leads = leadsOf(db);
      return {
        on,
        own: !!own,
        places: places.map((x) => {
          const c = counts.find((y) => y.place === x.id);
          return { id: x.id, state: x.state, district: x.district!, constituency: x.constituency!, total: c?.total ?? 0, linked: c?.linked ?? 0, active: c?.active ?? 0, leads: own ? [] : leads.get(x.id) ?? [] };
        }),
        at: at && { id: at.id, constituency: at.constituency!, keeps },
        // The link is a key to the page, so only those who hand it out get it.
        list: list
          .sort((a, b) => a.mandal.localeCompare(b.mandal) || (a.village ?? "").localeCompare(b.village ?? ""))
          .map(({ id, mandal, village, person, accounts, code, openedAt, lastAt, trainedBy }) => ({ id, mandal, village, person, accounts, code: keeps ? code : undefined, linked: !!code, openedAt, lastAt, trainedBy })),
      };
    });
  },

  /** Elections in this person's area, for the notice on every tab and for the tab itself. */
  "admin.socialelection": async () => {
    const u = await requireAdmin();
    // The team map shows the same tabs, also to people who do not work with posts.
    if (!can.social(u)) return { on: false, may: false, list: [], places: [] };
    const on = await localsOn();
    const own = ownPlace(u);
    const recent = Date.now() - 30 * 864e5;
    const list = (await listElections())
      .filter((e) => votingEnds(e) > recent && (!u.scopeState || e.areas.some((a) => a.split("/")[0] === u.scopeState)) && (!own || e.areas.some((a) => own === a || own.startsWith(`${a}/`))))
      .sort((a, b) => votingEnds(a) - votingEnds(b))
      .map((e) => ({ ...e, stage: stageOf(e), may: setsElection(u, e.areas) }));
    const may = setsElection(u, []);
    const places = on && may ? (await listPlaces()).filter((x) => isConstituency(x.id) && placeInArea(u, x.id)).sort(byName).map((x) => ({ id: x.id, state: x.state as StateKey, district: x.district!, constituency: x.constituency! })) : [];
    return { on, may, list, places };
  },
};

export type LocalPage = Awaited<ReturnType<typeof localPage>>;
/** What the phone page of one mandal or village shows. Only approved posts, no names of staff, nothing about other places. */
export async function localPage(x: SocialLocal) {
  const key = localKey(x.id);
  const today = dayIST();
  const [heads, shares, elections, place] = await Promise.all([listPosts(), listShares({ place: key }), listElections(), getRecord("place", x.place)]);
  const mine = new Map<string, ShareRow>(shares.map((y) => [y.postId, y]));
  const posted = (id: string) => Object.keys(mine.get(id)?.links ?? {}).length > 0;
  const held = heldBy(elections, x.place);
  const up = heads.filter((p) => p.status === "stopped" && posted(p.id) && !mine.get(p.id)!.downAt);
  const open = held ? [] : heads.filter((p) => p.status === "approved" && inWeek(p.day, today) && reachesLocal(p, x.place)).sort((a, b) => b.day.localeCompare(a.day) || (a.time ?? "99").localeCompare(b.time ?? "99"));
  const full = (await Promise.all(open.map((p) => getRecord("post", p.id)))).filter((p) => p !== null);
  return {
    mandal: x.mandal,
    village: x.village,
    constituency: place?.constituency ?? "",
    accounts: x.accounts,
    today,
    held: held && { until: votingEnds(held) },
    stopped: up.map((p) => ({ id: p.id, title: p.title, reason: p.stopReason, links: Object.values(mine.get(p.id)!.links).map((l) => l.url) })),
    posts: full.map((p) => {
      const share = mine.get(p.id);
      const apps = appsFor(p);
      return {
        id: p.id, title: p.title, day: p.day, time: p.time, late: p.day < today, apps, words: Object.fromEntries(apps.map((k) => [k, p.words[k] ?? ""])) as Partial<Record<(typeof apps)[number], string>>,
        pictures: p.pictures, video: p.video, tip: p.tip, ai: p.ai === "labelled", line: share?.line,
        links: Object.fromEntries(apps.filter((k) => share?.links[k]).map((k) => [k, share!.links[k]!.url])) as Partial<Record<(typeof apps)[number], string>>,
      };
    }),
  };
}
