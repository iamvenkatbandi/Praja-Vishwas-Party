import { can, requireAdmin, inScope } from "../auth";
import { audit, read, tx, type AdminUser, type DB } from "../db";
import { farm, isUrgent, listFarmCases, waitsNow, type FarmHead } from "../farmers";
import { notFound, redirect } from "../http";
import { phoneOf } from "./legal";
import { wingsOn } from "../wing-work";
import { canHold, centreTrouble, electionKey, farmAccess, farmElection, farmField, farmHead, farmManage, farmNumbers, inFarmArea, isQuiet, villageKey, type FarmTeam, type VillageMeeting } from "@/lib/farmers";
import { dayIST, daysTo } from "@/lib/legal";
import { FARMERS_WING } from "@/lib/org-plan";
import { placeKey, tidyName } from "@/lib/social";
import type { WingState } from "@/lib/wing-work";
import { addMonths, isMonth, wingOpen } from "@/lib/wing-work";

/* Data for the Farmers' Wing's work pages. What a person may see of each problem is decided by farmAccess. */

const HOME = "/admin/farmers-wing";
const STATES: WingState[] = ["AP", "TG"];

/** A problem in a list: never the person's name or number, because lists are on screen longest. */
function row(c: FarmHead, db: DB) {
  const { id, caseNo, type, title, status, state, district, constituency, mandal, village, nextDate, nextWhat, damage, createdAt, closedAt, ticketNo } = c;
  return {
    id, caseNo, type, title, status, state, district, constituency, mandal, village, nextDate, nextWhat, damage, createdAt, closedAt, ticketNo,
    answered: !!c.answer, holder: db.admins.find((a) => a.id === c.holderId)?.name ?? c.localName, waits: waitsNow(c), urgent: isUrgent(c),
  };
}

/** Constituencies the party already knows, so that the same one is not written in two ways. */
function constituencies(db: DB, cases: { state: string; district: string; constituency?: string }[]) {
  const names = new Map<string, { district: string; name: string }>();
  const add = (state: string, district?: string, name?: string) => {
    const key = district && name ? placeKey(state, district, name) : "";
    if (key && !names.has(key)) names.set(key, { district: district!, name: tidyName(name!) });
  };
  db.units.forEach((x) => x.type === "constituency" && add(x.state, x.district, x.name));
  db.admins.forEach((a) => add(a.scopeState ?? "", a.scopeDistrict, a.scopeConstituency));
  cases.forEach((c) => add(c.state, c.district, c.constituency));
  return [...names.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The day somebody last spoke to a leader, or the last meeting of the place, whichever is later. */
const lastSeen = (t: FarmTeam, meetings: VillageMeeting[]) =>
  [...t.days, ...meetings.filter((m) => m.status === "held" && (t.village ? villageKey(m) === villageKey(t) : villageKey({ ...m, village: "" }) === villageKey(t))).map((m) => m.day)].sort().at(-1) ?? t.createdAt.slice(0, 10);

/** Opening a record is written in the audit log, once in ten minutes for each person. */
async function noteOpening(u: AdminUser, caseNo: string) {
  const since = new Date(Date.now() - 10 * 60e3).toISOString();
  const seen = await read((db) => db.audit.slice(0, 200).some((a) => a.at > since && a.actor === u.email && a.action === "farmers.open" && a.target === caseNo));
  if (!seen) await tx((db) => audit(db, { actor: u.email, action: "farmers.open", target: caseNo }));
}

/** Everybody who may open the wing's tabs with records in them. */
async function worker(may: (u: AdminUser) => boolean = can.farmers) {
  const u = await requireAdmin();
  if (!can.farmers(u) || !may(u)) redirect(HOME);
  return { u, on: await wingsOn() };
}

export const farmersViews = {
  /** Today, Help calls, Crop damage and Family support. The party's coordinators get only the numbers of their area. */
  "admin.farmersdesk": async () => {
    const u = await requireAdmin();
    const numbersOnly = !can.farmers(u);
    if (numbersOnly && !can.farmersNumbers(u)) redirect(can.seeOrg(u) ? `${HOME}/map` : "/admin");
    const on = await wingsOn();
    const today = dayIST();
    const month = today.slice(0, 7);
    const mine = (p: { state: string; district: string }) => (numbersOnly ? inScope(u, p) : inFarmArea(u, p as FarmHead));
    const [cases, meetings, teams, centres, elections] = on
      ? await Promise.all([listFarmCases(), farm.list("meeting"), farm.list("team"), farm.list("centre"), farm.list("setting")])
      : [[], [], [], [], []];
    const open = cases.filter((c) => (numbersOnly ? inScope(u, c) : farmAccess(u, c)));
    // A family's record that this person may not open shows only its number.
    const closed = numbersOnly || u.role === "farmers_family" ? [] : cases.filter((c) => c.type === "family" && !farmAccess(u, c) && inFarmArea(u, c));
    const areaMeetings = meetings.filter(mine);
    const areaTeams = teams.filter(mine);
    const areaCentres = centres.filter((c) => mine(c) && !c.endedAt);
    const isOpen = open.filter((c) => wingOpen(c));
    const field = !numbersOnly && farmField(u);
    const quiet = areaTeams.filter((t) => isQuiet(lastSeen(t, areaMeetings), today)).length;
    const report = !numbersOnly && farmHead(u) && Number(today.slice(8)) <= 10;
    return read((db) => ({
      on,
      numbersOnly,
      numbers: {
        damage: isOpen.filter((c) => c.type === "damage").length,
        waiting: isOpen.filter((c) => c.type !== "damage" && c.type !== "family" && !c.answer).length,
        payments: isOpen.filter((c) => c.type === "payment").length,
        villages: new Set(areaMeetings.filter((m) => m.status === "held" && m.day.startsWith(month)).map(villageKey)).size,
        family: isOpen.filter((c) => c.type === "family").length,
      },
      month,
      five: u.role === "farmers_family" ? null : farmNumbers(month, open.filter((c) => mine(c)), areaMeetings, areaTeams),
      canAdd: on && !numbersOnly && can.addFarmers(u),
      cases: numbersOnly ? [] : open.map((c) => row(c, db)),
      privateNos: closed.map((c) => ({ caseNo: c.caseNo, open: wingOpen(c) })),
      /** The field work of the next 7 days, and what went wrong at the last visit. */
      meetings: field ? areaMeetings.filter((m) => m.status === "planned" && daysTo(m.day, today) <= 7).sort((a, b) => a.day.localeCompare(b.day)) : [],
      centres: field ? areaCentres.filter((c) => centreTrouble(c.visits[0]).length || (c.nextVisit && daysTo(c.nextVisit, today) <= 7)).map((c) => ({ id: c.id, name: c.name, district: c.district, crop: c.crop, nextVisit: c.nextVisit, trouble: centreTrouble(c.visits[0]) })) : [],
      quiet: field ? quiet : 0,
      report: report ? addMonths(month, -1) : null,
      elections: STATES.filter((s) => !u.scopeState || u.scopeState === s).map((state) => {
        const e = elections.find((x) => x.id === electionKey(state));
        return { state, on: !!e?.on, by: e?.by, at: e?.at, canSet: on && !numbersOnly && farmElection(u, state) };
      }),
      constituencies: numbersOnly ? [] : constituencies(db, open),
    }));
  },

  /** One problem, damaged field or family. */
  "admin.farmercase": async (q: URLSearchParams) => {
    const { u, on } = await worker();
    if (!on) redirect(HOME);
    const c = await farm.get("case", q.get("id") ?? "");
    const access = c && farmAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, c.caseNo);
    const full = access === "full";
    return read((db) => {
      const { files, holderId, ...rest } = c;
      const holder = db.admins.find((a) => a.id === holderId);
      const near = (a: AdminUser) => (a.scopeConstituency ? (inFarmArea(a, c) ? 0 : 1) : a.scopeDistrict === c.district ? 2 : a.scopeState ? 3 : 4);
      return {
        c: rest,
        full,
        manage: farmManage(u, c),
        waits: waitsNow(c),
        urgent: isUrgent(c),
        files: full ? files : [],
        fileCount: files.length,
        holder: holder && { id: holder.id, name: holder.name, mobile: phoneOf(db, holder), active: holder.active },
        /** The people of the area, nearest first. A family goes only to the family support in-charges and the President. */
        staff: db.admins
          .filter((a) => a.active && canHold(a, c))
          .sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
          .map((a) => ({ id: a.id, name: a.name, area: a.scopeConstituency || a.scopeDistrict || a.scopeState || "Whole wing" })),
        constituencies: constituencies(db, [c]),
      };
    });
  },

  "admin.farmercentres": async () => {
    const { u, on } = await worker(farmField);
    const centres = on ? (await farm.list("centre")).filter((c) => inFarmArea(u, c)) : [];
    return read((db) => ({ on, today: dayIST(), centres: centres.sort((a, b) => Number(!!a.endedAt) - Number(!!b.endedAt) || (a.nextVisit ?? "9").localeCompare(b.nextVisit ?? "9")), constituencies: constituencies(db, centres) }));
  },

  "admin.farmermeetings": async () => {
    const { u, on } = await worker(farmField);
    const meetings = on ? (await farm.list("meeting")).filter((m) => inFarmArea(u, m)) : [];
    return read((db) => ({ on, today: dayIST(), meetings: meetings.sort((a, b) => b.day.localeCompare(a.day)), constituencies: constituencies(db, meetings) }));
  },

  /** The leaders of mandals and villages: the wing's own list, and the ones appointed on the team map who are not in it yet. */
  "admin.farmerteams": async () => {
    const { u, on } = await worker(farmField);
    const [teams, meetings] = on ? await Promise.all([farm.list("team"), farm.list("meeting")]) : [[], []];
    const mine = teams.filter((t) => inFarmArea(u, t));
    return read((db) => {
      const units = new Map(db.units.map((x) => [x.id, x]));
      const above = (id: string | null | undefined, type: string) => {
        for (let x = units.get(id ?? ""); x; x = units.get(x.parentId ?? "")) if (x.type === type) return x.name;
      };
      const have = new Set(mine.map(villageKey));
      const fromMap = db.committees.flatMap((c) => {
        const x = c.key === FARMERS_WING && c.unitId ? units.get(c.unitId) : undefined;
        const leader = c.seats[0]?.name;
        if (!x || !leader || !x.district || (x.type !== "mandal" && x.type !== "village")) return [];
        const p = { state: x.state as WingState, district: x.district, constituency: above(x.id, "constituency"), mandal: above(x.id, "mandal") ?? "", village: x.type === "village" ? x.name : undefined };
        return inFarmArea(u, p) && !have.has(villageKey(p)) ? [{ ...p, id: c.id, leader }] : [];
      });
      return {
        on,
        teams: mine.map((t) => ({ ...t, last: lastSeen(t, meetings) })).map((t) => ({ ...t, quiet: isQuiet(t.last) })).sort((a, b) => a.last.localeCompare(b.last)),
        fromMap,
        constituencies: constituencies(db, mine),
      };
    });
  },

  /** One month of the wing in numbers, for each district. No names. */
  "admin.farmersreport": async (q: URLSearchParams) => {
    const { u, on } = await worker(farmHead);
    const thisMonth = dayIST().slice(0, 7);
    const asked = q.get("month") ?? "";
    const month = isMonth(asked) && asked >= "2026-01" && asked <= thisMonth ? asked : thisMonth;
    const [cases, meetings, teams] = on ? await Promise.all([listFarmCases(), farm.list("meeting"), farm.list("team")]) : [[], [], []];
    const [c, m, t] = [cases.filter((x) => inFarmArea(u, x)), meetings.filter((x) => inFarmArea(u, x)), teams.filter((x) => inFarmArea(u, x))];
    const districts = [...new Map([...c.filter((x) => x.type !== "family"), ...m, ...t].map((x) => [`${x.state}/${x.district}`, { state: x.state, district: x.district }])).values()];
    const at = (p: { state: string; district: string }) => (x: { state: string; district: string }) => x.state === p.state && x.district === p.district;
    return {
      on, month, current: month === thisMonth, previous: month > "2026-01" ? addMonths(month, -1) : undefined, next: month < thisMonth ? addMonths(month, 1) : undefined,
      area: u.scopeDistrict || u.scopeState || "",
      total: farmNumbers(month, c, m, t),
      late: month === thisMonth ? c.filter((x) => x.type !== "family" && waitsNow(x)?.late).length : null,
      districts: districts.map((p) => ({ ...p, ...farmNumbers(month, c.filter(at(p)), m.filter(at(p)), t.filter(at(p))) }))
        .filter((d) => d.calls + d.closed + d.answeredOf + d.visitedOf + d.tenants + d.payments + d.villages > 0).sort((a, b) => a.state.localeCompare(b.state) || a.district.localeCompare(b.district)),
    };
  },
};
