import { can, inScope, requireAdmin } from "../auth";
import { read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { listWorkerCases, workerWaitsNow, workers, workersOn, type WorkerHead } from "../workers";
import { passTargets, passedOn } from "../wing-pass";
import { phoneOf } from "./legal";
import { constituencies, noteOpening } from "./wing";
import {
  accidentAt, accidentDays, cardsGot, endsSoon, inWorkersArea, isAccident, isGroup, missingPapers, workersAccess, workersCanHold, workersField, workersHead, workersManage, workersNumbers, workersStateHead, workersTeamKey,
  type CardCamp, type WorkersTeam,
} from "@/lib/workers";
import { dayIST, daysTo } from "@/lib/legal";
import { WORKERS_WING } from "@/lib/org-plan";
import { addMonths, didIn, electionKey, isMonth, missedMonths, teamColour, wingOpen, type WingState } from "@/lib/wing-work";

/* Data for the Workers' Wing's work pages. What a person may see of each problem is decided by workersAccess. */

const HOME = "/admin/workers-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A problem in a list: never a person's or an employer's name or number. */
const row = (c: WorkerHead, db: DB) => {
  const { id, caseNo, type, title, state, district, constituency, mandal, village, status, nextDate, nextWhat, ticketNo, createdAt, closedAt } = c;
  return {
    id, caseNo, type, title, state, district, constituency, mandal, village, status, nextDate, nextWhat, ticketNo, createdAt, closedAt, people: 1 + c.others.length, answered: !!c.answer, waits: workerWaitsNow(c),
    step: isAccident(c) ? accidentAt(c.accident) : null, died: c.accident?.hurt === "died", holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName,
  };
};

/** Everybody who may open the wing's tabs with records in them. */
async function worker(may: (u: AdminUser) => boolean = can.workers) {
  const u = await requireAdmin();
  if (!can.workers(u) || !may(u)) redirect(HOME);
  return { u, on: await workersOn() };
}

const colourOf = (t: WorkersTeam, today: string) => {
  const missed = missedMonths(t, today);
  return { missed, colour: teamColour(missed) };
};
const lists = async (on: boolean) =>
  on ? await Promise.all([listWorkerCases(), workers.list("camp"), workers.list("team"), workers.list("setting")]) : ([[], [], [], []] as [WorkerHead[], CardCamp[], WorkersTeam[], { id: string; on: boolean }[]]);

export const workersViews = {
  /** Today, Help calls and Accidents. The party's coordinators get only the numbers of their area. */
  "admin.workersdesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.workers(u);
    if (numbersOnly && !can.workersNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await workersOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inWorkersArea(u, p as WorkerHead));
    const field = !numbersOnly && workersField(u);
    const [cases, camps, teams, settings] = await lists(on);
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : workersAccess(u, c)));
    const isOpen = open.filter((c) => wingOpen(c));
    const [areaCamps, areaTeams] = [camps.filter(mine), teams.filter(mine)];
    const groups = areaTeams.filter(isGroup);
    const redOf = (list: WorkersTeam[]) => list.filter((t) => colourOf(t, today).colour === "red").length;
    const soon = areaCamps.filter((c) => c.status === "planned" && daysTo(c.day, today) <= 7).sort((a, b) => a.day.localeCompare(b.day));
    const passed = on && !numbersOnly ? await passedOn("workers", u) : [];
    const states = STATES.filter((x) => !u.scopeState || u.scopeState === x);
    return read((db) => ({
      on,
      numbersOnly,
      passed,
      numbers: {
        accidents: isOpen.filter((c) => isAccident(c) && workerWaitsNow(c)).length,
        waiting: isOpen.filter((c) => !isAccident(c) && !c.answer).length,
        camps: soon.filter((c) => daysTo(c.day, today) >= 0).length,
        // A group counts as active when it did something this month or last month.
        groups: groups.filter((t) => didIn(t, month) || didIn(t, addMonths(month, -1))).length,
      },
      month,
      five: workersNumbers(month, open.filter(mine), areaCamps, areaTeams),
      canAdd: on && !numbersOnly,
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      camps: field ? soon.map(({ id, day, spot, district, office, helpers }) => ({ id, day, spot, district, office: !!office, helpers })) : [],
      meetings: field ? groups.filter((t) => t.next && daysTo(t.next, today) <= 7).sort((a, b) => a.next!.localeCompare(b.next!)).map(({ id, name, next, meets, district }) => ({ id, name, next: next!, meets, district })) : [],
      back: field ? areaCamps.reduce((n, c) => n + (c.back ?? 0), 0) : 0,
      ending: field ? areaCamps.filter((c) => endsSoon(c, today)).reduce((n, c) => n + cardsGot(c), 0) : 0,
      redGroups: field ? redOf(groups) : 0,
      redTeams: field ? redOf(areaTeams.filter((t) => !isGroup(t))) : 0,
      report: !numbersOnly && workersHead(u) && Number(today.slice(8)) <= 10 ? addMonths(month, -1) : null,
      states: states.map((state) => ({ state, election: !!settings.find((x) => x.id === electionKey(state))?.on, canSet: on && !numbersOnly && workersStateHead(u, state) })),
      constituencies: numbersOnly ? [] : constituencies(db, open),
    }));
  },

  /** One problem. */
  "admin.workerscase": async (q: URLSearchParams) => {
    const { u, on } = await worker();
    if (!on) redirect(HOME);
    const c = await workers.get("case", q.get("id") ?? "");
    const access = c && workersAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, "workers.open", c.caseNo);
    const passTo = await passTargets("workers");
    const full = access === "full";
    return read((db) => {
      const { files, holderId, ...rest } = c;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inWorkersArea(a, c) ? 0 : 1) : a.scopeDistrict === c.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        passTo,
        full,
        manage: workersManage(u, c),
        waits: workerWaitsNow(c),
        accident: isAccident(c) ? { at: accidentAt(c.accident), days: accidentDays(c), missing: missingPapers(c.accident) } : null,
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        /** The people of the area, nearest first. */
        staff: db.admins
          .filter((a) => a.active && workersCanHold(a, c))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        constituencies: constituencies(db, [c]),
      };
    });
  },

  "admin.workerscamps": async () => {
    const { u, on } = await worker(workersField);
    const [list, settings] = on ? await Promise.all([workers.list("camp"), workers.list("setting")]) : [[], []];
    const mine = list.filter((c) => inWorkersArea(u, c));
    const today = dayIST();
    const states = STATES.filter((x) => !u.scopeState || u.scopeState === x);
    const elections = states.filter((x) => settings.find((y) => y.id === electionKey(x))?.on);
    return read((db) => ({
      on, today, elections,
      camps: mine
        .map(({ got, ...c }) => ({ ...c, cardsGot: cardsGot({ got }), ending: endsSoon({ ...c, got }, today), stopped: c.status === "planned" && c.day >= today && elections.includes(c.state) && !c.legalOk }))
        .sort((a, b) => Number(a.status !== "planned") - Number(b.status !== "planned") || (a.status === "planned" ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day))),
      constituencies: constituencies(db, mine),
    }));
  },

  /** Work groups, and the village and ward teams. */
  "admin.workersteams": async () => {
    const { u, on } = await worker(workersField);
    const mine = on ? (await workers.list("team")).filter((t) => inWorkersArea(u, t)) : [];
    const today = dayIST();
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const above = (id: string | null | undefined, type: string) => {
        for (let x = units.get(id ?? ""); x; x = units.get(x.parentId ?? "")) if (x.type === type) return x.name;
      };
      const have = new Set(mine.map(workersTeamKey));
      return {
        on, today,
        teams: mine.map((t) => ({ ...t, ...colourOf(t, today) })).sort((a, b) => b.missed - a.missed || a.district.localeCompare(b.district) || a.leader.localeCompare(b.leader)),
        /** Village and work group leaders appointed on the team map that are not in this list yet. */
        fromMap: db.committees.flatMap((c) => {
          const x = (c.key === WORKERS_WING || c.under === WORKERS_WING) && c.unitId ? units.get(c.unitId) : undefined;
          const leader = c.seats[0]?.name;
          if (!x?.district || !leader) return [];
          const at = { state: x.state as WingState, district: x.district, constituency: above(x.id, "constituency"), leader, id: c.id };
          const t = c.key === WORKERS_WING && x.type === "village" ? { ...at, kind: "village" as const, mandal: above(x.id, "mandal") ?? "", village: x.name, name: undefined }
            : c.under === WORKERS_WING && x.type === "constituency" ? { ...at, kind: "group" as const, mandal: "", village: undefined, name: c.name } : undefined;
          return t && inWorkersArea(u, t) && !have.has(workersTeamKey(t)) ? [t] : [];
        }),
        constituencies: constituencies(db, mine),
      };
    });
  },

  /** One month of the wing in numbers, for each district. No names. */
  "admin.workersreport": async (q: URLSearchParams) => {
    const { u, on } = await worker(workersHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, camps, teams] = await lists(on);
    const mine = <T extends { state: string; district: string }>(list: T[]) => list.filter((x) => inWorkersArea(u, x as unknown as WorkerHead));
    const [c, k, t] = [mine(cases), mine(camps), mine(teams)];
    const districts = [...new Map([...c, ...k, ...t].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: workersNumbers(month, c, k, t),
      late: month === thisMonth ? c.filter((x) => workerWaitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...workersNumbers(month, c.filter(at(p)), k.filter(at(p)), t.filter(at(p))) }))
        .filter((x) => x.calls + x.accidents + x.cases + x.active + x.meetings + x.cards + x.people > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
