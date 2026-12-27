import { can, inScope, requireAdmin } from "../auth";
import { read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { listTraderCases, moneyOpen, traderWaitsNow, traders, tradersOn, type TraderHead } from "../traders";
import { passTargets, passedOn } from "../wing-pass";
import { phoneOf } from "./legal";
import { constituencies, noteOpening } from "./wing";
import {
  dueThisMonth, inTradersArea, insurerWaits, isGroup, isLoss, listOf, lossAt, lossDays, missingPapers, orderNeeds, remindNow, tradersAccess, tradersCanHold, tradersField, tradersHead, tradersManage, tradersNumbers, tradersStateHead, tradersTeamKey,
  type HelpDay, type JointOrder, type PaperReminder, type TradersTeam,
} from "@/lib/traders";
import { dayIST, daysTo } from "@/lib/legal";
import { TRADERS_WING } from "@/lib/org-plan";
import { addMonths, didIn, electionKey, isMonth, missedMonths, teamColour, wingOpen, type WingState } from "@/lib/wing-work";

/* Data for the Traders' Wing's work pages. What a person may see of each problem is decided by tradersAccess. */

const HOME = "/admin/traders-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A problem in a list: never a person's or a shop's name or number. */
const row = (c: TraderHead, db: DB) => {
  const { id, caseNo, type, title, state, district, constituency, mandal, village, status, due, nextDate, nextWhat, ticketNo, createdAt, closedAt } = c;
  return {
    id, caseNo, type, title, state, district, constituency, mandal, village, status, due, nextDate, nextWhat, ticketNo, createdAt, closedAt, list: listOf(c), people: 1 + c.others.length, answered: !!c.answer, waits: traderWaitsNow(c),
    step: isLoss(c) ? lossAt(c) : null, holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName,
  };
};

/** Everybody who may open the wing's tabs with records in them. */
async function trader(may: (u: AdminUser) => boolean = can.traders) {
  const u = await requireAdmin();
  if (!can.traders(u) || !may(u)) redirect(HOME);
  return { u, on: await tradersOn() };
}

const colourOf = (t: TradersTeam, today: string) => {
  const missed = missedMonths(t, today);
  return { missed, colour: teamColour(missed) };
};
const lists = async (on: boolean) =>
  on ? await Promise.all([listTraderCases(), traders.list("day"), traders.list("team"), traders.list("setting"), traders.list("reminder"), traders.list("order")])
    : ([[], [], [], [], [], []] as [TraderHead[], HelpDay[], TradersTeam[], { id: string; on: boolean }[], PaperReminder[], JointOrder[]]);

export const tradersViews = {
  /** Today and the three lists of problems. The party's coordinators get only the numbers of their area. */
  "admin.tradersdesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.traders(u);
    if (numbersOnly && !can.tradersNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await tradersOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inTradersArea(u, p as TraderHead));
    const field = !numbersOnly && tradersField(u);
    const [cases, days, teams, settings, reminders, orders] = await lists(on);
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : tradersAccess(u, c)));
    const isOpen = open.filter((c) => wingOpen(c));
    const [areaDays, areaTeams, areaReminders] = [days.filter(mine), teams.filter(mine), reminders.filter(mine)];
    const groups = areaTeams.filter(isGroup);
    const redOf = (list: TradersTeam[]) => list.filter((t) => colourOf(t, today).colour === "red").length;
    const passed = on && !numbersOnly ? await passedOn("traders", u) : [];
    const money = on && !numbersOnly ? await moneyOpen(u) : 0;
    const states = STATES.filter((x) => !u.scopeState || u.scopeState === x);
    return read((db) => ({
      on,
      numbersOnly,
      passed,
      money,
      numbers: {
        fraud: open.filter((c) => c.type === "fraud" && dayIST(c.createdAt) === today).length,
        waiting: isOpen.filter((c) => !isLoss(c) && !c.answer).length,
        papers: isOpen.filter((c) => dueThisMonth(c, today)).length + areaReminders.filter((r) => !r.told && r.due.slice(0, 7) <= month).reduce((n, r) => n + r.shops, 0),
        // A group counts as active when it did something this month or last month.
        groups: groups.filter((t) => didIn(t, month) || didIn(t, addMonths(month, -1))).length,
      },
      month,
      five: tradersNumbers(month, open.filter(mine), areaDays, areaTeams),
      canAdd: on && !numbersOnly,
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      days: field ? areaDays.filter((d) => d.status === "planned" && daysTo(d.day, today) <= 7).sort((a, b) => a.day.localeCompare(b.day)).map(({ id, day, spot, district, expert }) => ({ id, day, spot, district, expert: !!expert })) : [],
      meetings: field ? groups.filter((t) => t.next && daysTo(t.next, today) <= 7).sort((a, b) => a.next!.localeCompare(b.next!)).map(({ id, name, next, meets, district }) => ({ id, name, next: next!, meets, district })) : [],
      reminders: field ? areaReminders.filter((r) => remindNow(r, today)).sort((a, b) => a.due.localeCompare(b.due)).map(({ id, kind, spot, shops, due, district }) => ({ id, kind, spot, shops, due, district })) : [],
      orders: field ? orders.filter((o) => o.status === "asking").flatMap((o) => {
        const t = groups.find((x) => x.id === o.team);
        return t ? [{ id: o.id, item: o.item, group: t.name, prices: o.prices.length, ready: !orderNeeds(o) }] : [];
      }) : [],
      redGroups: field ? redOf(groups) : 0,
      redTeams: field ? redOf(areaTeams.filter((t) => !isGroup(t))) : 0,
      report: !numbersOnly && tradersHead(u) && Number(today.slice(8)) <= 10 ? addMonths(month, -1) : null,
      states: states.map((state) => ({ state, election: !!settings.find((x) => x.id === electionKey(state))?.on, canSet: on && !numbersOnly && tradersStateHead(u, state) })),
      constituencies: numbersOnly ? [] : constituencies(db, open),
    }));
  },

  /** One problem. */
  "admin.traderscase": async (q: URLSearchParams) => {
    const { u, on } = await trader();
    if (!on) redirect(HOME);
    const c = await traders.get("case", q.get("id") ?? "");
    const access = c && tradersAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, "traders.open", c.caseNo);
    const passTo = await passTargets("traders");
    const full = access === "full";
    return read((db) => {
      const { files, holderId, ...rest } = c;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inTradersArea(a, c) ? 0 : 1) : a.scopeDistrict === c.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        passTo,
        full,
        manage: tradersManage(u, c),
        waits: traderWaitsNow(c),
        loss: isLoss(c) ? { at: lossAt(c), days: lossDays(c), missing: missingPapers(c), insurer: insurerWaits(c) } : null,
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        /** The people of the area, nearest first. */
        staff: db.admins
          .filter((a) => a.active && tradersCanHold(a, c))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        constituencies: constituencies(db, [c]),
      };
    });
  },

  /** The reminders and the free help days, on the tab Papers and loans. */
  "admin.traderspapers": async () => {
    const { u, on } = await trader(tradersField);
    const [days, reminders, settings] = on ? await Promise.all([traders.list("day"), traders.list("reminder"), traders.list("setting")]) : [[], [], []];
    const mine = days.filter((d) => inTradersArea(u, d));
    const list = reminders.filter((r) => inTradersArea(u, r));
    const today = dayIST();
    const elections = STATES.filter((x) => (!u.scopeState || u.scopeState === x) && settings.find((y) => y.id === electionKey(x))?.on);
    return read((db) => ({
      on, today, elections,
      days: mine.map((d) => ({ ...d, stopped: d.status === "planned" && d.day >= today && elections.includes(d.state) && !d.legalOk }))
        .sort((a, b) => Number(a.status !== "planned") - Number(b.status !== "planned") || (a.status === "planned" ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day))),
      reminders: list.map((r) => ({ ...r, now: remindNow(r, today) })).sort((a, b) => Number(!!a.told) - Number(!!b.told) || a.due.localeCompare(b.due)),
      constituencies: constituencies(db, [...mine, ...list]),
    }));
  },

  /** Complaints that somebody took money in the party's name. Nobody but the Founder. */
  "admin.tradersmoney": async () => {
    const { on } = await trader((u) => u.role === "founder");
    return { on, today: dayIST(), list: on ? (await traders.list("money")).sort((a, b) => a.status.localeCompare(b.status) * -1 || b.createdAt.localeCompare(a.createdAt)) : [] };
  },

  /** Market groups with their joint orders, and the village and ward teams. */
  "admin.tradersteams": async () => {
    const { u, on } = await trader(tradersField);
    const [teams, orders] = on ? await Promise.all([traders.list("team"), traders.list("order")]) : [[], []];
    const mine = teams.filter((t) => inTradersArea(u, t));
    const today = dayIST();
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const above = (id: string | null | undefined, type: string) => {
        for (let x = units.get(id ?? ""); x; x = units.get(x.parentId ?? "")) if (x.type === type) return x.name;
      };
      const have = new Set(mine.map(tradersTeamKey));
      return {
        on, today,
        teams: mine.map((t) => ({ ...t, ...colourOf(t, today), orders: orders.filter((o) => o.team === t.id).map((o) => ({ ...o, needs: orderNeeds(o) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) })).sort((a, b) => b.missed - a.missed || a.district.localeCompare(b.district) || a.leader.localeCompare(b.leader)),
        /** Village and market group leaders appointed on the team map that are not in this list yet. */
        fromMap: db.committees.flatMap((c) => {
          const x = (c.key === TRADERS_WING || c.under === TRADERS_WING) && c.unitId ? units.get(c.unitId) : undefined;
          const leader = c.seats[0]?.name;
          if (!x?.district || !leader) return [];
          const at = { state: x.state as WingState, district: x.district, constituency: above(x.id, "constituency"), leader, id: c.id };
          const t = c.key === TRADERS_WING && x.type === "village" ? { ...at, kind: "village" as const, mandal: above(x.id, "mandal") ?? "", village: x.name, name: undefined }
            : c.under === TRADERS_WING && x.type === "constituency" ? { ...at, kind: "street" as const, mandal: "", village: undefined, name: c.name } : undefined;
          return t && inTradersArea(u, t) && !have.has(tradersTeamKey(t)) ? [t] : [];
        }),
        constituencies: constituencies(db, mine),
      };
    });
  },

  /** One month of the wing in numbers, for each district. No names. */
  "admin.tradersreport": async (q: URLSearchParams) => {
    const { u, on } = await trader(tradersHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, days, teams] = await lists(on);
    const mine = <T extends { state: string; district: string }>(list: T[]) => list.filter((x) => inTradersArea(u, x as unknown as TraderHead));
    const [c, k, t] = [mine(cases), mine(days), mine(teams)];
    const districts = [...new Map([...c, ...k, ...t].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: tradersNumbers(month, c, k, t),
      late: month === thisMonth ? c.filter((x) => traderWaitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...tradersNumbers(month, c.filter(at(p)), k.filter(at(p)), t.filter(at(p))) }))
        .filter((x) => x.calls + x.losses + x.cases + x.active + x.meetings + x.papers + x.people > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
