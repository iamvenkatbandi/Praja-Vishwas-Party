import { can, requireAdmin } from "../auth";
import { read } from "../db";
import { redirect } from "../http";
import { listPlaces, listPosts, listRecords, listShares, moreOn, passedWaiting } from "../social";
import { addDays, dayIST, mondayOf } from "@/lib/legal";
import { platformKeys, approves, desksOf, isConstituency, ownPlace, placeInArea, postsFor, type SocialPlace, type StateKey } from "@/lib/social";
import { REPLY_HOURS, answersFor, isWaiting, type SocialNumbers, type SocialReply } from "@/lib/social-more";
import { mainAccounts, type Platform } from "@/lib/social-map";
import { byName, leadsOf, open } from "./social";

/* Data for the Social Media Wing's Local news, Replies and Weekly report, and for the two desks that get false news and fake accounts. */

const name = (x: SocialPlace) => ({ id: x.id, state: x.state, district: x.district, constituency: x.constituency });

export const socialMoreViews = {
  "admin.socialnews": async () => {
    const u = await open();
    const on = await moreOn();
    const places = on ? (await listPlaces()).filter((x) => placeInArea(u, x.id)).sort(byName) : [];
    const byId = new Map(places.map((x) => [x.id, x]));
    const news = on ? (await listRecords("news")).filter((n) => placeInArea(u, n.place)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
    const desks = desksOf(u);
    return {
      on,
      own: ownPlace(u),
      /** Constituencies this person may send news for. */
      from: places.filter((x) => isConstituency(x.id) && postsFor(u, x.id)).map(name),
      news: news.map((n) => {
        const x = byId.get(n.place);
        return {
          ...n,
          where: x ? name(x) : { id: n.place, state: n.place.split("/")[0] as StateKey, district: n.place.split("/")[1], constituency: n.place.split("/")[2] },
          mayChange: n.status === "new" && postsFor(u, n.place),
          /** The teams that may make a post from it. */
          takes: n.status === "new" ? desks.filter((d) => d === "main" || d === answersFor(n.place)) : [],
          mayPass: n.status === "new" && desks.includes(answersFor(n.place)),
        };
      }),
    };
  },

  "admin.socialreplies": async () => {
    const u = await open();
    const on = await moreOn();
    const own = ownPlace(u);
    const desks = desksOf(u);
    const sees = (place: string) => (place === "main" ? desks.includes("main") : placeInArea(u, place));
    const [places, replies, answers] = on ? await Promise.all([listPlaces(), listRecords("reply"), listRecords("answer")]) : [[], [], []];
    const byId = new Map(places.map((x) => [x.id, x]));
    const states = desks.length ? desks : [u.scopeState];
    return {
      on,
      own,
      desks,
      approves: approves(u),
      /** The accounts whose comments this person may write down. */
      from: [...desks.map((id) => ({ id: id as string, state: id === "main" ? undefined : (id as string), district: undefined as string | undefined, constituency: undefined as string | undefined })), ...places.filter((x) => isConstituency(x.id) && postsFor(u, x.id)).sort(byName).map(name)],
      replies: replies
        .filter((r) => sees(r.place))
        .sort((a, b) => Number(isWaiting(b)) - Number(isWaiting(a)) || (isWaiting(a) ? a.createdAt.localeCompare(b.createdAt) : b.updatedAt.localeCompare(a.updatedAt)))
        .map(({ log, ...r }: SocialReply) => {
          const team = desks.includes(answersFor(r.place));
          return {
            ...r,
            log: team ? log : [],
            constituency: byId.get(r.place)?.constituency ?? r.place.split("/")[2],
            mayAnswer: (r.status === "open" && team) || (r.status === "check" && approves(u).includes(answersFor(r.place))),
            mayClose: team && (r.status === "open" || r.status === "check"),
            mayPost: r.status === "ready" && postsFor(u, r.place),
          };
        }),
      answers: answers
        .filter((a) => desks.includes(a.from) || (a.approvedAt && (a.from === "main" || states.includes(a.from))))
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((a) => ({ ...a, mayEdit: desks.includes(a.from), mayApprove: approves(u).includes(a.from) })),
    };
  },

  /** False news for the Fact check desk, or fake accounts and threats for the Legal Wing. */
  "admin.socialpassed": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    const to = q.get("to") === "legal" ? ("legal" as const) : ("facts" as const);
    return { list: (await passedWaiting(u, to)).map(({ id, replyNo, place, platform, url, text, createdAt }) => ({ id, replyNo, place, platform, url, text, createdAt })) };
  },

  /** The week in numbers, for the leads. */
  "admin.socialreport": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    const teams = can.social(u) ? approves(u) : [];
    if (!teams.length) redirect("/admin/social-media-wing");
    const on = await moreOn();
    const today = dayIST();
    const thisWeek = mondayOf(today);
    const asked = q.get("week") ?? "";
    const valid = /^\d{4}-\d\d-\d\d$/.test(asked) && !Number.isNaN(Date.parse(asked)) && asked >= "2026-01-01" && asked <= today;
    const from = valid ? mondayOf(asked) : thisWeek;
    const to = addDays(from, 6);
    const before = addDays(from, -7);
    const during = (t?: string) => !!t && dayIST(t) >= from && dayIST(t) <= to;

    const [allPosts, allPlaces, numbers, news, replies] = on
      ? await Promise.all([listPosts(), listPlaces(), listRecords("numbers", "week", [from, before]), listRecords("news"), listRecords("reply")])
      : [[], [], [], [], []];
    const places = allPlaces.filter((x) => placeInArea(u, x.id)).sort(byName);
    const areas = places.filter((x) => isConstituency(x.id));
    const sent = allPosts.filter((p) => p.approvedAt && p.status !== "stopped" && teams.includes(p.from) && p.day >= from && p.day <= to);
    // A place may post a few days late, so links are looked up for the posts of the last weeks too.
    const recent = allPosts.filter((p) => p.approvedAt && p.day >= addDays(from, -21) && p.day <= to).map((p) => p.id);
    const shares = recent.length ? await listShares({ postIds: recent }) : [];
    const links = new Map<string, number>();
    const postedBy = new Map<string, number>();
    for (const x of shares) {
      const n = Object.values(x.links).filter((l) => during(l.at)).length;
      if (n) links.set(x.place, (links.get(x.place) ?? 0) + n);
      if (Object.keys(x.links).length && isConstituency(x.place) && placeInArea(u, x.place)) postedBy.set(x.postId, (postedBy.get(x.postId) ?? 0) + 1);
    }
    const of = (place: string, week: string): SocialNumbers | undefined => numbers.find((n) => n.place === place && n.week === week);
    const active = (id: string) => (links.get(id) ?? 0) + (of(id, from)?.own ?? 0) > 0;

    // Followers are compared only for accounts whose number was written in both weeks.
    const accounts = [...(teams.includes("main") ? [{ id: "main", open: platformKeys.filter((k) => mainAccounts[k]) }] : []), ...places.map((x) => ({ id: x.id, open: platformKeys.filter((k) => x.accounts[k]?.url) }))].filter((x) => x.open.length);
    const follow = platformKeys.map((k: Platform) => {
      let followers = 0, change = 0, compared = 0, views = 0, written = 0;
      for (const { id } of accounts) {
        const n = of(id, from)?.accounts[k];
        const old = of(id, before)?.accounts[k]?.followers;
        views += n?.views ?? 0;
        if (n?.followers === undefined) continue;
        written++;
        followers += n.followers;
        if (old !== undefined) { change += n.followers - old; compared++; }
      }
      return { platform: k, followers, views, written, change: compared ? change : undefined };
    }).filter((x) => x.written || x.views);

    const myNews = news.filter((n) => placeInArea(u, n.place) && during(n.createdAt));
    const myReplies = replies.filter((r) => teams.includes(answersFor(r.place)));
    const came = myReplies.filter((r) => during(r.createdAt));
    const answered = came.filter((r) => r.readyAt);
    const byState = teams.includes("main") || teams.length > 1;
    const groups = [...new Set(areas.map((x) => (byState ? x.state : x.district!)))].map((g) => {
      const list = areas.filter((x) => (byState ? x.state : x.district) === g);
      return { name: g as string, places: list.length, active: list.filter((x) => active(x.id)).length, links: list.reduce((n, x) => n + (links.get(x.id) ?? 0), 0) };
    });
    return read((db) => {
      const leads = leadsOf(db);
      return {
        on,
        teams,
        from,
        to,
        current: from === thisWeek,
        next: from === thisWeek ? undefined : addDays(from, 7),
        previous: before,
        posts: sent.length,
        places: areas.length,
        active: areas.filter((x) => active(x.id)).length,
        links: [...links].filter(([id]) => isConstituency(id) && placeInArea(u, id)).reduce((n, [, x]) => n + x, 0),
        follow,
        unwritten: accounts.filter((x) => !Object.keys(of(x.id, from)?.accounts ?? {}).length).length,
        accounts: accounts.length,
        best: sent.map((p) => ({ id: p.id, postNo: p.postNo, title: p.title, views: p.views, result: p.result, places: postedBy.get(p.id) ?? 0 })).sort((a, b) => (b.views ?? -1) - (a.views ?? -1) || b.places - a.places).slice(0, 5),
        help: areas.filter((x) => !active(x.id)).map((x) => ({ ...name(x), leads: leads.get(x.id) ?? [], open: platformKeys.some((k) => x.accounts[k]?.url) })),
        news: { sent: myNews.length, used: myNews.filter((n) => n.status === "used").length },
        replies: {
          came: came.length,
          answered: answered.length,
          inTime: answered.filter((r) => Date.parse(r.readyAt!) - Date.parse(r.createdAt) <= REPLY_HOURS * 3600e3).length,
          waiting: myReplies.filter((r) => r.status === "open" || r.status === "check").length,
          passed: came.filter((r) => r.kind !== "question").length,
        },
        groups,
        byState,
      };
    });
  },
};
