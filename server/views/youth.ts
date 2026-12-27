import { can, inScope, requireAdmin } from "../auth";
import { read, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { passTargets, passedOn } from "../wing-pass";
import { wingsOn } from "../wing-work";
import { workersOn } from "../workers";
import { listYouthCases, youth, youthWaitsNow, type YouthHead } from "../youth";
import { phoneOf } from "./legal";
import { constituencies, noteOpening } from "./wing";
import {
  agentDanger, agentToCheck, bloodFrom, inYouthArea, inYouthState, isYouthPrivate, jobState, youthAccess, youthCanHold, youthField, youthHead, youthManage, youthNumbers, youthOffice, youthStateHead, youthTeamKey,
  type YouthTeam,
} from "@/lib/youth";
import { dayIST, daysTo } from "@/lib/legal";
import { YOUTH_WING } from "@/lib/org-plan";
import { addMonths, electionKey, isMonth, missedMonths, teamColour, wingOpen, type WingState } from "@/lib/wing-work";

/* Data for the Youth Wing's work pages. What a person may see of each problem is decided by youthAccess. */

const HOME = "/admin/youth-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A problem in a list: never a person's name or number, and nothing but the number and the state of a private one. */
function row(c: YouthHead, db: DB) {
  const { id, caseNo, status, state, nextDate, createdAt, closedAt } = c;
  const base = { id, caseNo, status, state, nextDate, createdAt, closedAt, answered: !!c.answer, waits: youthWaitsNow(c) };
  if (isYouthPrivate(c)) return { ...base, closed: true as const };
  const { type, title, district, constituency, mandal, village, nextWhat, ticketNo } = c;
  return { ...base, closed: false as const, type, title, district, constituency, mandal, village, nextWhat, ticketNo, holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName };
}

/** Everybody who may open the wing's tabs with records in them. */
async function worker(may: (u: AdminUser) => boolean = can.youth) {
  const u = await requireAdmin();
  if (!can.youth(u) || !may(u)) redirect(HOME);
  return { u, on: await wingsOn() };
}

const colourOf = (t: YouthTeam, today: string) => {
  const missed = missedMonths(t, today);
  return { missed, colour: teamColour(missed) };
};

export const youthViews = {
  /** Today and Help calls. The party's coordinators get only the numbers of their area. */
  "admin.youthdesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.youth(u);
    if (numbersOnly && !can.youthNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await wingsOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const office = !numbersOnly && youthOffice(u);
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inYouthArea(u, p as YouthHead));
    const [cases, jobs, fairs, agents, teams, settings] = on
      ? await Promise.all([listYouthCases(), youth.list("job"), youth.list("fair"), youth.list("agent"), youth.list("team"), youth.list("setting")])
      : [[], [], [], [], [], []];
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : youthAccess(u, c)));
    // A private record that this person may not open shows only that it exists.
    const closed = numbersOnly || u.role === "youth_care" ? 0 : cases.filter((c) => isYouthPrivate(c) && wingOpen(c) && !youthAccess(u, c) && inYouthArea(u, c)).length;
    const isOpen = open.filter((c) => wingOpen(c));
    const n = (type: YouthHead["type"]) => isOpen.filter((c) => c.type === type).length;
    const areaTeams = teams.filter(mine);
    const red = areaTeams.filter((t) => colourOf(t, today).colour === "red").length;
    const agentOf = new Map(agents.map((a) => [a.id, a]));
    const states = jobs.filter(mine).map((j) => jobState(j, agentOf.get(j.agentId ?? ""), today));
    const inState = office ? agents.filter((a) => inYouthState(u, a)) : [];
    const passed = on && !numbersOnly ? await passedOn("youth", u) : [];
    const toWorkers = await workersOn();
    return read((db) => ({
      on,
      numbersOnly,
      passed,
      numbers: { private: isOpen.filter(isYouthPrivate).length, agents: n("agent"), blood: n("blood"), jobs: states.filter((x) => x === "ready").length, red },
      toWorkers,
      privateOpen: closed,
      month,
      five: u.role === "youth_care" ? null : youthNumbers(month, open.filter(mine), jobs.filter(mine), fairs.filter(mine), areaTeams),
      canAdd: on && !numbersOnly,
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      /** Agents that are not on the government list or have a warning, the ones people asked about lately first. */
      warnings: inState.filter(agentDanger).map((a) => ({ id: a.id, name: a.name, district: a.district, listed: a.listed, abroad: a.abroad, asked: a.asked.filter((d) => -daysTo(d, today) <= 30).length }))
        .sort((a, b) => b.asked - a.asked || a.name.localeCompare(b.name)).slice(0, 5),
      agentsToCheck: !numbersOnly && youthField(u) ? inState.filter((a) => agentToCheck(a, today)).length : 0,
      jobsToCheck: !numbersOnly && youthField(u) ? states.filter((x) => x === "check" || x === "agent").length : 0,
      fairs: !numbersOnly && youthField(u) ? fairs.filter((f) => mine(f) && f.status === "planned" && daysTo(f.day, today) <= 30).sort((a, b) => a.day.localeCompare(b.day)).map(({ id, day, district, constituency, spot }) => ({ id, day, district, constituency, spot })) : [],
      red: !numbersOnly && youthField(u) ? red : 0,
      report: !numbersOnly && youthHead(u) && Number(today.slice(8)) <= 10 ? addMonths(month, -1) : null,
      states: STATES.filter((x) => !u.scopeState || u.scopeState === x).map((state) => ({ state, election: !!settings.find((x) => x.id === electionKey(state))?.on, canSet: on && !numbersOnly && youthStateHead(u, state) })),
      constituencies: numbersOnly ? [] : constituencies(db, open),
    }));
  },

  /** One problem. */
  "admin.youthcase": async (q: URLSearchParams) => {
    const { u, on } = await worker();
    if (!on) redirect(HOME);
    const c = await youth.get("case", q.get("id") ?? "");
    const access = c && youthAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, "youth.open", c.caseNo);
    const full = access === "full";
    const passTo = await passTargets("youth");
    return read((db) => {
      const { files, holderId, ...rest } = c;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inYouthArea(a, c) ? 0 : 1) : a.scopeDistrict === c.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        passTo,
        full,
        manage: youthManage(u, c),
        office: youthOffice(u),
        waits: youthWaitsNow(c),
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        /** The people of the area, nearest first. A private problem goes only to the private help in-charges and the President. */
        staff: db.admins
          .filter((a) => a.active && youthCanHold(a, c))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        constituencies: constituencies(db, [c]),
      };
    });
  },

  /** Job news of the whole state, and the job fairs of the person's area. */
  "admin.youthjobs": async () => {
    const { u, on } = await worker(youthOffice);
    const [jobs, fairs, agents] = on ? await Promise.all([youth.list("job"), youth.list("fair"), youth.list("agent")]) : [[], [], []];
    const today = dayIST();
    const canEdit = on && youthField(u);
    const agentOf = new Map(agents.map((a) => [a.id, a]));
    const order = { check: 0, agent: 0, ready: 1, over: 2 };
    const mine = jobs.filter((j) => inYouthState(u, j)).map((j) => {
      const agent = agentOf.get(j.agentId ?? "");
      return { ...j, agent: agent?.name, stage: jobState(j, agent, today), canEdit: canEdit && inYouthArea(u, j) };
    });
    return read((db) => ({
      on, today, canEdit,
      jobs: mine.sort((a, b) => order[a.stage] - order[b.stage] || a.lastDay.localeCompare(b.lastDay)),
      fairs: fairs.filter((f) => inYouthArea(u, f)).sort((a, b) => Number(a.status !== "planned") - Number(b.status !== "planned") || (a.status === "planned" ? a.day.localeCompare(b.day) : b.day.localeCompare(a.day))),
      /** For a job abroad: only agents that send people to other countries. */
      agents: agents.filter((a) => a.abroad && inYouthState(u, a)).map((a) => ({ id: a.id, name: a.name, district: a.district, ok: a.listed === "yes" && !agentDanger(a) && !agentToCheck(a, today) })).sort((a, b) => a.name.localeCompare(b.name)),
      constituencies: constituencies(db, mine),
    }));
  },

  "admin.youthagents": async () => {
    const { u, on } = await worker(youthOffice);
    const agents = on ? (await youth.list("agent")).filter((a) => inYouthState(u, a)) : [];
    const today = dayIST();
    return {
      on, today, canCheck: youthField(u), canRemove: youthHead(u),
      agents: agents.map(({ asked, ...a }) => ({ ...a, asked: asked.length, askedLast: asked[0], danger: agentDanger(a), toCheck: agentToCheck(a, today) }))
        .sort((a, b) => Number(b.danger) - Number(a.danger) || Number(b.toCheck) - Number(a.toCheck) || b.asked - a.asked || a.name.localeCompare(b.name)),
    };
  },

  "admin.youthhelpers": async () => {
    const { u, on } = await worker(youthOffice);
    const helpers = on ? (await youth.list("helper")).filter((h) => inYouthArea(u, h)) : [];
    const today = dayIST();
    return read((db) => ({
      on, today,
      helpers: helpers.map((h) => ({ ...h, from: h.blood && bloodFrom(h.blood, today) })).sort((a, b) => (a.from ?? "").localeCompare(b.from ?? "") || a.name.localeCompare(b.name)),
      constituencies: constituencies(db, helpers),
    }));
  },

  "admin.youthteams": async () => {
    const { u, on } = await worker(youthField);
    const mine = on ? (await youth.list("team")).filter((t) => inYouthArea(u, t)) : [];
    const today = dayIST();
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const above = (id: string | null | undefined, type: string) => {
        for (let x = units.get(id ?? ""); x; x = units.get(x.parentId ?? "")) if (x.type === type) return x.name;
      };
      const have = new Set(mine.map(youthTeamKey));
      return {
        on, today,
        teams: mine.map((t) => ({ ...t, ...colourOf(t, today) })).sort((a, b) => b.missed - a.missed || a.district.localeCompare(b.district) || a.leader.localeCompare(b.leader)),
        /** Village and ward leaders appointed on the team map that are not in this list yet. */
        fromMap: db.committees.flatMap((c) => {
          const x = (c.key === YOUTH_WING || c.under === YOUTH_WING) && c.unitId ? units.get(c.unitId) : undefined;
          const leader = c.seats[0]?.name;
          if (!x?.district || !leader) return [];
          const at = { state: x.state as WingState, district: x.district, constituency: above(x.id, "constituency"), leader, id: c.id };
          const t = c.key === YOUTH_WING && x.type === "village" ? { ...at, kind: "village" as const, mandal: above(x.id, "mandal") ?? "", village: x.name, name: undefined }
            : c.under === YOUTH_WING && x.type === "constituency" ? { ...at, kind: "ward" as const, mandal: "", village: undefined, name: c.name } : undefined;
          return t && inYouthArea(u, t) && !have.has(youthTeamKey(t)) ? [t] : [];
        }),
        constituencies: constituencies(db, mine),
      };
    });
  },

  /** One month of the wing in numbers, for each district. No names. */
  "admin.youthreport": async (q: URLSearchParams) => {
    const { u, on } = await worker(youthHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, jobs, fairs, teams] = on ? await Promise.all([listYouthCases(), youth.list("job"), youth.list("fair"), youth.list("team")]) : [[], [], [], []];
    const mine = <T extends { state: string; district: string }>(list: T[]) => list.filter((x) => inYouthArea(u, x as unknown as YouthHead));
    const [c, j, f, t] = [mine(cases).filter((x) => !isYouthPrivate(x)), mine(jobs), mine(fairs), mine(teams)];
    const districts = [...new Map([...c, ...j, ...f, ...t].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: youthNumbers(month, c, j, f, t),
      late: month === thisMonth ? c.filter((x) => youthWaitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...youthNumbers(month, c.filter(at(p)), j.filter(at(p)), f.filter(at(p)), t.filter(at(p))) }))
        .filter((d) => d.calls + d.closed + d.answeredOf + d.jobs + d.teams + d.booths + d.people > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
