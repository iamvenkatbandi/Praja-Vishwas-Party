import { can, inScope, requireAdmin } from "../auth";
import { read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { listProCases, proWaitsNow, professionals, prosOn, type ProHead } from "../professionals";
import { passTargets, passedOn } from "../wing-pass";
import { phoneOf } from "./legal";
import { constituencies, noteOpening } from "./wing";
import {
  councilSeats, expertFor, hasDoctor, inExpertArea, inProArea, needsExpert, proAccess, proCanHold, proField, proHead, proManage, proNumbers, proStateHead, proTeamKey, readyToAsk,
  type CouncilSeat, type ProExpert, type ProTeam, type ServiceDay,
} from "@/lib/professionals";
import { dayIST, daysTo } from "@/lib/legal";
import { PROFESSIONALS_WING } from "@/lib/org-plan";
import { addMonths, electionKey, isMonth, missedMonths, teamColour, wingOpen, type WingState } from "@/lib/wing-work";

/* Data for the Professionals' Wing's work pages. What a person may see of each question is decided by proAccess. */

const HOME = "/admin/professionals-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A question in a list: never a person's name or number. */
function row(c: ProHead, db: DB) {
  const { id, caseNo, status, state, nextDate, nextWhat, createdAt, closedAt, type, title, district, constituency, mandal, village, ticketNo } = c;
  return {
    id, caseNo, status, state, nextDate, nextWhat, createdAt, closedAt, type, title, district, constituency, mandal, village, ticketNo, answered: !!c.answer, waits: proWaitsNow(c),
    hasExpert: !!c.expert, asked: c.asked?.wing, holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName,
  };
}

/** Everybody who may open the wing's tabs with records in them. */
async function worker(may: (u: AdminUser) => boolean = can.professionals) {
  const u = await requireAdmin();
  if (!can.professionals(u) || !may(u)) redirect(HOME);
  return { u, on: await prosOn() };
}

const colourOf = (t: ProTeam, today: string) => {
  const missed = missedMonths(t, today);
  return { missed, colour: teamColour(missed) };
};
const electionStates = (settings: { id: string; on: boolean }[]) => STATES.filter((x) => settings.find((k) => k.id === electionKey(x))?.on);
/** A planned day that may not be held as things are: an election is on and the Legal Wing said nothing yet. */
const stopped = (d: ServiceDay, elections: WingState[]) => d.status === "planned" && !d.legalOk && elections.includes(d.state);

export const professionalsViews = {
  /** Today and Questions. The party's coordinators get only the numbers of their area. */
  "admin.prodesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.professionals(u);
    if (numbersOnly && !can.professionalsNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await prosOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inProArea(u, p as ProHead));
    const field = !numbersOnly && proField(u);
    const [cases, days, experts, teams, settings] = on
      ? await Promise.all([listProCases(), professionals.list("day"), professionals.list("expert"), professionals.list("team"), professionals.list("setting")])
      : [[], [], [], [], []];
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : proAccess(u, c)));
    const isOpen = open.filter((c) => wingOpen(c));
    const [areaDays, areaExperts, areaTeams] = [days.filter(mine), experts.filter(mine), teams.filter(mine)];
    const red = areaTeams.filter((t) => colourOf(t, today).colour === "red").length;
    const elections = electionStates(settings);
    const soon = areaDays.filter((d) => d.status === "planned" && daysTo(d.day, today) <= 14).sort((a, b) => a.day.localeCompare(b.day));
    const passed = on && !numbersOnly ? await passedOn("professionals", u) : [];
    return read((db) => ({
      on,
      numbersOnly,
      passed,
      numbers: {
        noExpert: isOpen.filter((c) => needsExpert({ ...c, answered: !!c.answer })).length,
        waiting: isOpen.filter((c) => c.expert && !c.answer).length,
        days: soon.filter((d) => daysTo(d.day, today) >= 0 && daysTo(d.day, today) < 7).length,
        experts: areaExperts.filter((e) => e.check).length,
        red,
      },
      month,
      five: proNumbers(month, open, areaDays, areaExperts, areaTeams),
      canAdd: on && !numbersOnly,
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      days: field ? soon.map((d) => ({ id: d.id, day: d.day, mandal: d.mandal, district: d.district, jobs: [...new Set(d.experts.map((e) => e.job))], doctor: hasDoctor(d), stopped: stopped(d, elections) })) : [],
      /** Council seats whose voter form is open. */
      seats: field ? (Object.keys(councilSeats) as CouncilSeat[]).filter((k) => councilSeats[k].from <= today && (!u.scopeState || u.scopeState === councilSeats[k].state)) : [],
      toCheck: field ? areaExperts.filter((e) => !e.check).length : 0,
      readyToAsk: field ? areaExperts.filter((e) => readyToAsk(e, today)).length : 0,
      red: field ? red : 0,
      report: !numbersOnly && proHead(u) && Number(today.slice(8)) <= 10 ? addMonths(month, -1) : null,
      states: STATES.filter((x) => !u.scopeState || u.scopeState === x).map((state) => ({ state, election: elections.includes(state), canSet: on && !numbersOnly && proStateHead(u, state) })),
      constituencies: numbersOnly ? [] : constituencies(db, open),
    }));
  },

  /** One question. */
  "admin.procase": async (q: URLSearchParams) => {
    const { u, on } = await worker();
    if (!on) redirect(HOME);
    const c = await professionals.get("case", q.get("id") ?? "");
    const access = c && proAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, "professionals.open", c.caseNo);
    const full = access === "full";
    const passTo = await passTargets("professionals");
    const [experts, cases] = await Promise.all([professionals.list("expert"), listProCases()]);
    const need = expertFor[c.type];
    const at = (e: ProExpert) => (e.job === need ? 0 : 4) + (e.district === c.district ? 0 : 1);
    const mine = experts.find((e) => e.id === c.expert?.id);
    return read((db) => {
      const { files, holderId, ...rest } = c;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inProArea(a, c) ? 0 : 1) : a.scopeDistrict === c.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        passTo,
        full,
        manage: proManage(u, c),
        field: proField(u),
        waits: proWaitsNow(c),
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        staff: db.admins
          .filter((a) => a.active && proCanHold(a, c))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        need,
        expert: c.expert && { ...c.expert, job: mine?.job, skill: mine?.skill, mobile: mine?.mobile },
        /** Experts with a checked job and degree: the right profession and the same district first. */
        experts: wingOpen(c) && !c.answer
          ? experts.filter((e) => e.check && e.state === c.state && inExpertArea(u, e)).sort((a, b) => at(a) - at(b) || a.name.localeCompare(b.name))
            .map((e) => ({ id: e.id, name: e.name, job: e.job, skill: e.skill, district: e.district, mobile: e.mobile, busy: cases.filter((x) => x.expert?.id === e.id && wingOpen(x) && !x.answer).length }))
          : [],
        constituencies: constituencies(db, [c]),
      };
    });
  },

  "admin.proexperts": async () => {
    const { u, on } = await worker();
    const [all, cases] = on ? await Promise.all([professionals.list("expert"), listProCases()]) : [[], []];
    const list = all.filter((e) => inExpertArea(u, e));
    const today = dayIST();
    return read((db) => ({
      on, today, canAdd: on && proField(u),
      experts: list.map((e) => ({ ...e, askReady: readyToAsk(e, today), canEdit: proField(u) && inProArea(u, e), busy: cases.filter((c) => c.expert?.id === e.id && wingOpen(c) && !c.answer).length }))
        .sort((a, b) => Number(!!a.check) - Number(!!b.check) || a.name.localeCompare(b.name)),
      constituencies: constituencies(db, list),
    }));
  },

  "admin.prodays": async () => {
    const { u, on } = await worker(proField);
    const [all, experts, settings] = on ? await Promise.all([professionals.list("day"), professionals.list("expert"), professionals.list("setting")]) : [[], [], []];
    const today = dayIST();
    const elections = electionStates(settings);
    const days = all.filter((d) => inProArea(u, d));
    return read((db) => ({
      on, today, elections,
      days: days.map((d) => ({ ...d, doctor: hasDoctor(d), stopped: stopped(d, elections) }))
        .sort((a, b) => Number(a.status !== "planned") - Number(b.status !== "planned") || (a.status === "planned" ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day))),
      experts: experts.filter((e) => e.check && inExpertArea(u, e)).map(({ id, name, job, state, district, mobile }) => ({ id, name, job, state, district, mobile })).sort((a, b) => a.name.localeCompare(b.name)),
      constituencies: constituencies(db, days),
    }));
  },

  "admin.provoters": async () => {
    const { u, on } = await worker(proField);
    const list = on ? (await professionals.list("voters")).filter((v) => inProArea(u, v)) : [];
    const today = dayIST();
    const sum = (x: typeof list) => x.reduce((n, v) => n + v.helped, 0);
    return read((db) => ({
      on, today,
      month: sum(list.filter((v) => v.day.startsWith(today.slice(0, 7)))),
      total: sum(list),
      seats: (Object.keys(councilSeats) as CouncilSeat[]).filter((k) => !u.scopeState || u.scopeState === councilSeats[k].state).map((id) => ({ id, open: councilSeats[id].from <= today, helped: sum(list.filter((v) => v.seat === id)) })),
      list: list.sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt)).slice(0, 200),
      constituencies: constituencies(db, list),
    }));
  },

  "admin.proteams": async () => {
    const { u, on } = await worker(proField);
    const mine = on ? (await professionals.list("team")).filter((t) => inProArea(u, t)) : [];
    const today = dayIST();
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const above = (id: string | null | undefined, type: string) => {
        for (let x = units.get(id ?? ""); x; x = units.get(x.parentId ?? "")) if (x.type === type) return x.name;
      };
      const have = new Set(mine.map(proTeamKey));
      return {
        on, today,
        teams: mine.map((t) => ({ ...t, ...colourOf(t, today) })).sort((a, b) => b.missed - a.missed || a.district.localeCompare(b.district) || a.leader.localeCompare(b.leader)),
        /** Village contacts and circle leaders appointed on the team map that are not in this list yet. */
        fromMap: db.committees.flatMap((c) => {
          const x = (c.key === PROFESSIONALS_WING || c.under === PROFESSIONALS_WING) && c.unitId ? units.get(c.unitId) : undefined;
          const leader = c.seats[0]?.name;
          if (!x?.district || !leader) return [];
          const at = { state: x.state as WingState, district: x.district, constituency: above(x.id, "constituency"), leader, id: c.id };
          const t = c.key === PROFESSIONALS_WING && x.type === "village" ? { ...at, kind: "village" as const, mandal: above(x.id, "mandal") ?? "", village: x.name, name: undefined }
            : c.under === PROFESSIONALS_WING && x.type === "constituency" ? { ...at, kind: "circle" as const, mandal: "", village: undefined, name: c.name } : undefined;
          return t && inProArea(u, t) && !have.has(proTeamKey(t)) ? [t] : [];
        }),
        constituencies: constituencies(db, mine),
      };
    });
  },

  /** One month of the wing in numbers, for each district. No names. */
  "admin.proreport": async (q: URLSearchParams) => {
    const { u, on } = await worker(proHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, days, experts, teams] = on ? await Promise.all([listProCases(), professionals.list("day"), professionals.list("expert"), professionals.list("team")]) : [[], [], [], []];
    const mine = <T extends { state: string; district: string }>(list: T[]) => list.filter((x) => inProArea(u, x as unknown as ProHead));
    const [c, d, e, t] = [mine(cases), mine(days), mine(experts), mine(teams)];
    const districts = [...new Map([...c, ...d, ...e, ...t].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: proNumbers(month, c, d, e, t),
      late: month === thisMonth ? c.filter((x) => proWaitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...proNumbers(month, c.filter(at(p)), d.filter(at(p)), e.filter(at(p)), t.filter(at(p))) }))
        .filter((x) => x.calls + x.closed + x.answeredOf + x.experts + x.mandals + x.helped + x.villages + x.people > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
