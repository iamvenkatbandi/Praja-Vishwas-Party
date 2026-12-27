import { can, inScope, requireAdmin } from "../auth";
import { now, read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { listWomenCases, noSafety, women, womenOn, womenWaitsNow, type WomenHead } from "../women";
import { passTargets, passedOn } from "../wing-pass";
import { phoneOf } from "./legal";
import { constituencies, noteOpening } from "./wing";
import {
  LEADERS_NEEDED, boothFull, careAt, careDays, careOpen, inWomenArea, isWomenPrivate, leaderReady, seatKey, spotKey, toCallToday, withMeetings, womenAccess, womenCanHold, womenField, womenHead, womenManage, womenNumbers, womenSafety,
  womenStateHead, type WomanLeader, type WomenMeeting, type WomenTeam,
} from "@/lib/women";
import { dayIST, daysTo } from "@/lib/legal";
import { WOMENS_WING } from "@/lib/org-plan";
import { addMonths, electionKey, isMonth, missedMonths, teamColour, wingOpen, type WingState } from "@/lib/wing-work";

/* Data for the Women's Wing's work pages. What a person may see of each problem is decided by womenAccess. */

const HOME = "/admin/womens-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A problem in a list: never a person's name or number, and nothing but the number and what is due of a private one. */
function row(c: WomenHead, db: DB) {
  const { id, caseNo, status, state, nextDate, createdAt, closedAt } = c;
  const base = { id, caseNo, status, state, nextDate, createdAt, closedAt, answered: !!c.answer, waits: womenWaitsNow(c) };
  if (isWomenPrivate(c)) return { ...base, closed: true as const };
  const { type, title, district, constituency, mandal, village, nextWhat, ticketNo } = c;
  return { ...base, closed: false as const, type, title, district, constituency, mandal, village, nextWhat, ticketNo, people: 1 + c.others.length, holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName };
}

/** Everybody who may open the wing's tabs with records in them. */
async function worker(may: (u: AdminUser) => boolean = can.women) {
  const u = await requireAdmin();
  if (!can.women(u) || !may(u)) redirect(HOME);
  return { u, on: await womenOn() };
}

const colourOf = (t: WomenTeam, today: string) => {
  const missed = missedMonths(t, today);
  return { missed, colour: teamColour(missed) };
};
/** The constituencies with a woman in the list, and how many are ready in each. */
function seatsOf(leaders: WomanLeader[]) {
  const seats = new Map<string, { state: WingState; district: string; constituency: string; ready: number; all: number }>();
  for (const l of leaders) {
    const x = seats.get(seatKey(l)) ?? { state: l.state, district: l.district, constituency: l.constituency, ready: 0, all: 0 };
    x.all++;
    if (leaderReady(l)) x.ready++;
    seats.set(seatKey(l), x);
  }
  return [...seats.values()].sort((a, b) => a.ready - b.ready || a.constituency.localeCompare(b.constituency));
}
const lists = async (on: boolean) =>
  on ? await Promise.all([listWomenCases(), women.list("meeting"), women.list("leader"), women.list("team"), women.list("setting")]) : ([[], [], [], [], []] as [WomenHead[], WomenMeeting[], WomanLeader[], WomenTeam[], { id: string; on: boolean }[]]);

export const womenViews = {
  /** Today, Help calls and Private help. The party's coordinators get only the numbers of their area. */
  "admin.womendesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.women(u);
    if (numbersOnly && !can.womenNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await womenOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const safetyOnly = u.role === "women_safety";
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inWomenArea(u, p as WomenHead));
    const field = !numbersOnly && womenField(u);
    const [cases, meetings, leaders, teams, settings] = await lists(on);
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : womenAccess(u, c)));
    // A private record that this person may not open shows only its number.
    const closed = numbersOnly || safetyOnly ? [] : cases.filter((c) => isWomenPrivate(c) && !womenAccess(u, c) && inWomenArea(u, c));
    const isOpen = open.filter((c) => wingOpen(c));
    const [areaMeetings, areaLeaders] = [meetings.filter(mine), leaders.filter(mine)];
    const areaTeams = teams.filter(mine).map((t) => withMeetings(t, areaMeetings));
    const red = areaTeams.filter((t) => colourOf(t, today).colour === "red").length;
    const soon = areaMeetings.filter((m) => m.status === "planned" && daysTo(m.day, today) <= 7).sort((a, b) => a.day.localeCompare(b.day));
    const passed = on && !numbersOnly ? await passedOn("women", u) : [];
    const states = STATES.filter((x) => !u.scopeState || u.scopeState === x);
    return read((db) => ({
      on,
      numbersOnly,
      passed,
      numbers: {
        // Not for the party's coordinators: in a small place even a number can point to a woman.
        toCall: numbersOnly ? 0 : [...isOpen, ...closed].filter((c) => wingOpen(c) && toCallToday({ ...c, answered: !!c.answer }, today)).length,
        private: numbersOnly ? 0 : isOpen.filter(isWomenPrivate).length,
        waiting: isOpen.filter((c) => !isWomenPrivate(c) && !c.answer).length,
        meetings: soon.filter((m) => daysTo(m.day, today) >= 0).length,
        red,
      },
      month,
      five: safetyOnly ? null : womenNumbers(month, open.filter(mine), areaMeetings, areaTeams, areaLeaders),
      canAdd: on && !numbersOnly,
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      privateNos: closed.map((c) => ({ caseNo: c.caseNo, open: wingOpen(c) })),
      meetings: field ? soon.map(({ id, kind, name, village, mandal, district, day, topic }) => ({ id, kind, name, village, mandal, district, day, topic })) : [],
      /** Constituencies that have a woman in the list, but not 3 who are ready. */
      short: field ? seatsOf(areaLeaders).filter((x) => x.ready < LEADERS_NEEDED).length : 0,
      booths: field ? areaTeams.filter((t) => t.kind === "booth" && !boothFull(t)).length : 0,
      red: field ? red : 0,
      report: !numbersOnly && womenHead(u) && Number(today.slice(8)) <= 10 ? addMonths(month, -1) : null,
      states: states.map((state) => ({
        state, election: !!settings.find((x) => x.id === electionKey(state))?.on, canSet: on && !numbersOnly && womenStateHead(u, state),
        /** Whether a trained woman takes private calls somewhere in this state. */
        safety: db.admins.some((a) => a.active && a.role === "women_safety" && a.scopeState === state),
      })),
      constituencies: numbersOnly ? [] : constituencies(db, open),
    }));
  },

  /** One problem. */
  "admin.womencase": async (q: URLSearchParams) => {
    const { u, on } = await worker();
    if (!on) redirect(HOME);
    let c = await women.get("case", q.get("id") ?? "");
    const access = c && womenAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, "women.open", c.caseNo);
    const closed = isWomenPrivate(c);
    // Everybody who works on a private record sees who opened it.
    const last = c.care?.opened.find((x) => x.by === u.name);
    if (closed && !c.erasedAt && (!last || Date.now() - Date.parse(last.at) > 10 * 60e3)) {
      const r = await women.update("case", c.id, (x) => {
        if (!x.care) return "none";
        x.care.opened = [{ at: now(), by: u.name }, ...x.care.opened].slice(0, 100);
      });
      if ("record" in r) c = r.record;
    }
    const full = access === "full";
    const passTo = await passTargets("women");
    const shown = c;
    const none = closed ? await noSafety(shown) : undefined;
    return read((db) => {
      const { files, holderId, ...rest } = shown;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inWomenArea(a, shown) ? 0 : 1) : a.scopeDistrict === shown.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        passTo,
        full,
        manage: womenManage(u, shown),
        waits: womenWaitsNow(shown),
        careAt: careAt(shown.care),
        careDays: careDays(shown.care),
        careOpen: careOpen(shown.care),
        noSafety: !!none,
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        /** The people of the area, nearest first. A private problem goes only to the Safety in-charges and the President. */
        staff: db.admins
          .filter((a) => a.active && womenCanHold(a, shown))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        /** Who can open a private record. */
        openers: closed ? db.admins.filter((a) => a.active && womenSafety(a) && inWomenArea(a, shown)).map((a) => ({ id: a.id, name: a.name, role: a.role })) : [],
        constituencies: constituencies(db, [shown]),
      };
    });
  },

  "admin.womenmeetings": async () => {
    const { u, on } = await worker(womenField);
    const list = on ? (await women.list("meeting")).filter((m) => inWomenArea(u, m)) : [];
    const today = dayIST();
    return read((db) => ({
      on, today,
      meetings: list.sort((a, b) => Number(a.status !== "planned") - Number(b.status !== "planned") || (a.status === "planned" ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day))),
      constituencies: constituencies(db, list),
    }));
  },

  "admin.womenleaders": async () => {
    const { u, on } = await worker(womenField);
    const list = on ? (await women.list("leader")).filter((l) => inWomenArea(u, l)) : [];
    return read((db) => ({
      on,
      seats: seatsOf(list),
      leaders: list.map((l) => ({ ...l, ready: leaderReady(l) })).sort((a, b) => a.constituency.localeCompare(b.constituency) || Number(b.ready) - Number(a.ready) || a.name.localeCompare(b.name)),
      constituencies: constituencies(db, list),
    }));
  },

  "admin.womenteams": async () => {
    const { u, on } = await worker(womenField);
    const [teams, meetings] = on ? await Promise.all([women.list("team"), women.list("meeting")]) : [[], []];
    const mine = teams.filter((t) => inWomenArea(u, t));
    const today = dayIST();
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const above = (id: string | null | undefined, type: string) => {
        for (let x = units.get(id ?? ""); x; x = units.get(x.parentId ?? "")) if (x.type === type) return x.name;
      };
      const have = new Set(mine.map(spotKey));
      return {
        on, today,
        teams: mine.map((t) => {
          const all = withMeetings(t, meetings);
          return { ...t, ...colourOf(all, today), last: all.acts[0], full: boothFull(t) };
        }).sort((a, b) => b.missed - a.missed || a.district.localeCompare(b.district) || a.leader.localeCompare(b.leader)),
        /** Village and ward leaders appointed on the team map that are not in this list yet. */
        fromMap: db.committees.flatMap((c) => {
          const x = (c.key === WOMENS_WING || c.under === WOMENS_WING) && c.unitId ? units.get(c.unitId) : undefined;
          const leader = c.seats[0]?.name;
          if (!x?.district || !leader) return [];
          const at = { state: x.state as WingState, district: x.district, constituency: above(x.id, "constituency"), leader, id: c.id };
          const t = c.key === WOMENS_WING && x.type === "village" ? { ...at, kind: "village" as const, mandal: above(x.id, "mandal") ?? "", village: x.name, name: undefined }
            : c.under === WOMENS_WING && x.type === "constituency" ? { ...at, kind: "ward" as const, mandal: "", village: undefined, name: c.name } : undefined;
          return t && inWomenArea(u, t) && !have.has(spotKey(t)) ? [t] : [];
        }),
        constituencies: constituencies(db, mine),
      };
    });
  },

  /** One month of the wing in numbers, for each district. No names, and nothing about private help. */
  "admin.womenreport": async (q: URLSearchParams) => {
    const { u, on } = await worker(womenHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, meetings, leaders, teams] = await lists(on);
    const mine = <T extends { state: string; district: string }>(list: T[]) => list.filter((x) => inWomenArea(u, x as unknown as WomenHead));
    const [c, m, l, t] = [mine(cases).filter((x) => !isWomenPrivate(x)), mine(meetings), mine(leaders), mine(teams)];
    const districts = [...new Map([...c, ...m, ...l, ...t].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: womenNumbers(month, c, m, t, l),
      late: month === thisMonth ? c.filter((x) => womenWaitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...womenNumbers(month, c.filter(at(p)), m.filter(at(p)), t.filter(at(p)), l.filter(at(p))) }))
        .filter((x) => x.calls + x.closed + x.answeredOf + x.active + x.meetings + x.booths + x.ready > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
