import { can, inScope, requireAdmin } from "../auth";
import { audit, read, tx, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { legalStarters } from "@/content/legal-papers";
import { getRecord, legalMoreOn, legalOn, listCandidates, listCases, listFilings, listLawyers, listPapers, listPollCalls, type CaseHead } from "../legal";
import { addDays, clocks, dayIST, daysTo, editLawyer, inLegalArea, isEmergency, isOpen, lawyerInArea, legalAccess, legalFilings, legalFund, legalManage, mondayOf, waitsFor, zoneOf } from "@/lib/legal";
import { candidateFor, seePollCall } from "@/lib/legal-elections";

/* Data for the Legal Wing's work page. What a person may see of each case is decided by legalAccess. */

export const legalStaff = (db: DB) => db.admins.filter((a) => can.legal(a));
/** The number to call a member of staff on: the one on the account, or on their own member record. */
export const phoneOf = (db: DB, a?: AdminUser) => a && (a.mobile || db.members.find((m) => m.id === a.memberId)?.mobile);
export const areaOf = (a: AdminUser) => a.scopeDistrict || a.scopeZone || a.scopeState || "";

/** The lawyers and heads work can be given to. Nearest first: the police station, then the same district, then the same zone or state. */
export async function staffNear(c: { state: string; district: string; place?: string }) {
  const cards = new Map((await listLawyers()).map((l) => [l.id, l]));
  const place = (c.place ?? "").toLowerCase();
  const covers = (id: string) => !!place && !!cards.get(id)?.stations.some((x) => place.includes(x.toLowerCase()));
  const near = (a: AdminUser) => (covers(a.id) ? -1 : a.scopeDistrict === c.district ? 0 : a.scopeDistrict ? 3 : a.scopeState === c.state && inLegalArea(a, c) ? 1 : 2);
  return read((db) =>
    legalStaff(db).filter((a) => a.active && a.role !== "legal_helpline" && a.role !== "founder").sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
      .map((a) => ({ id: a.id, name: a.name, area: areaOf(a), near: near(a) <= 1, covers: covers(a.id), checked: !!cards.get(a.id)?.checkedAt })));
}

const waits = (c: CaseHead) => waitsFor({ ...c, hasResult: !!c.result });

/** A case in a list. No names of members, because lists are on screen longest. */
function row(c: CaseHead, db: DB) {
  const lawyer = db.admins.find((a) => a.id === c.lawyerId);
  const { id, caseNo, type, title, status, state, district, place, callAt, arrestAt, calledBackAt, reachedAt, courtAt, released, nextDate, nextWhat, closedAt } = c;
  return { id, caseNo, type, title, status, state, district, place, callAt, arrestAt, calledBackAt, reachedAt, courtAt, released, nextDate, nextWhat, closedAt, lawyer: lawyer?.name, lawyerMobile: phoneOf(db, lawyer), waits: waits(c) };
}

/** Opening a case is written in the audit log, once in ten minutes for each person. */
async function noteOpening(u: AdminUser, caseNo: string) {
  const since = new Date(Date.now() - 10 * 60e3).toISOString();
  const seen = await read((db) => db.audit.slice(0, 200).some((a) => a.at > since && a.actor === u.email && a.action === "legal.open" && a.target === caseNo));
  if (!seen) await tx((db) => audit(db, { actor: u.email, action: "legal.open", target: caseNo }));
}

export const legalViews = {
  "admin.legaldesk": async () => {
    const u = await requireAdmin();
    if (u.role === "legal_fund") redirect("/admin/legal-wing/costs");
    const numbersOnly = !can.legal(u);
    if (numbersOnly && !can.legalNumbers(u)) redirect("/admin/legal-wing/map");
    const on = await legalOn();
    const all = on ? await listCases() : [];
    const mine = all.filter((c) => (numbersOnly ? inScope(u, c) : legalAccess(u, c)));
    const today = dayIST();
    const open = mine.filter(isOpen);
    const numbers = {
      emergencies: open.filter(isEmergency).length,
      week: open.filter((c) => c.nextDate && c.nextDate >= today && daysTo(c.nextDate, today) <= 7).length,
      late: open.filter((c) => waits(c)?.late).length,
      open: open.length,
    };
    const filings = on && !numbersOnly ? (await listFilings()).filter((f) => legalFilings(u) || f.ownerId === u.id) : [];
    const [candidates, calls] = numbersOnly ? [[], []] : await Promise.all([listCandidates(), listPollCalls()]);
    return read((db) => ({
      on,
      numbersOnly,
      numbers,
      canAdd: on && can.addLegal(u),
      canFile: on && legalFilings(u),
      /** Costs this person may approve now. */
      costsWaiting: legalFund(u) ? all.flatMap((c) => c.costs ?? []).filter((x) => x.status === "asked").length : 0,
      /** Polling day calls not solved yet, and candidates whose papers wait for this person. */
      pollCalls: calls.filter((c) => !c.doneAt && seePollCall(u, c)).length,
      candidates: candidates.filter((c) => candidateFor(u, c)).length,
      cases: numbersOnly ? [] : mine.map((c) => row(c, db)),
      filings: filings.map((f) => ({ ...f, owner: db.admins.find((a) => a.id === f.ownerId)?.name })),
      staff: legalFilings(u) ? legalStaff(db).filter((a) => a.active).map((a) => ({ id: a.id, name: a.name })) : [],
    }));
  },

  "admin.legalcase": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.legal(u) || !(await legalOn())) redirect("/admin/legal-wing");
    const c = await getRecord("case", q.get("id") ?? "");
    const access = c && legalAccess(u, c);
    if (!c || !access) notFound();
    await noteOpening(u, c.caseNo);
    const full = access === "full";
    const manage = legalManage(u, c);
    const staff = full ? await staffNear(c) : [];
    return read((db) => {
      const person = (id?: string) => {
        const a = db.admins.find((x) => x.id === id);
        return a && { id: a.id, name: a.name, mobile: phoneOf(db, a), active: a.active };
      };
      const { diary, proof, result, lawyerId, standInId, helperIds, costs = [], ...head } = c;
      const fact = full && c.factNo ? db.factChecks.find((f) => f.refNo === c.factNo) : undefined;
      return {
        c: head,
        full,
        manage,
        isLawyer: c.lawyerId === u.id,
        hasResult: !!result,
        waits: waits(c),
        lawyer: person(lawyerId),
        standIn: person(standInId),
        helpers: helperIds.map(person).filter((x) => x !== undefined),
        diary: full ? diary : [],
        proof: full ? proof.map(({ fileId, ...p }) => ({ ...p, hasFile: !!fileId })) : [],
        result: full ? result : undefined,
        costs: full ? costs.map(({ byId, ...x }) => ({ ...x, mine: byId === u.id })) : [],
        canPay: legalFund(u),
        factId: fact && can.factCheck(u) ? fact.id : undefined,
        staff,
      };
    });
  },

  /** Every cost, by case number only. The Legal Fund in-charge cannot open the cases. */
  "admin.legalcosts": async () => {
    const u = await requireAdmin();
    if (!legalFund(u)) redirect("/admin/legal-wing");
    const on = await legalOn();
    const cases = on ? await listCases() : [];
    return {
      on,
      founder: u.role === "founder",
      costs: cases
        .flatMap((c) => (c.costs ?? []).map(({ byId, ...x }) => ({ ...x, mine: byId === u.id, caseId: c.id, caseNo: c.caseNo, canOpen: legalAccess(u, c) !== null })))
        .sort((a, b) => b.at.localeCompare(a.at)),
    };
  },

  /**
   * The lawyers and legal heads. Heads see their area, a lawyer sees only their own card, and the helpline sees
   * who to phone for which police station.
   */
  "admin.legallawyers": async () => {
    const u = await requireAdmin();
    if (!can.legal(u)) redirect("/admin/legal-wing");
    const on = await legalMoreOn();
    const cards = new Map((await listLawyers()).map((l) => [l.id, l]));
    const open = on ? (await listCases()).filter(isOpen) : [];
    const helpline = u.role === "legal_helpline";
    return read((db) => ({
      on,
      helpline,
      one: u.role === "lawyer",
      lawyers: (on ? db.admins : [])
        .filter((a) => a.active && ["lawyer", "legal_head"].includes(a.role) && (a.id === u.id || (u.role !== "lawyer" && (u.role === "founder" || lawyerInArea(u, a)))))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((a) => {
          const l = cards.get(a.id);
          const state = a.scopeState ?? "";
          const base = { id: a.id, name: a.name, head: a.role === "legal_head", area: areaOf(a), state, mobile: phoneOf(db, a), stations: l?.stations ?? [], open: open.filter((c) => c.lawyerId === a.id).length, checked: !!l?.checkedAt };
          return helpline ? base : { ...base, barNo: l?.barNo, barCouncil: l?.barCouncil, checkedAt: l?.checkedAt, checkedBy: l?.checkedBy, training: l?.training ?? [], canEdit: editLawyer(u, a) };
        }),
    }));
  },

  /** The ready papers. Drafts are seen only by those who write them. */
  "admin.legalpapers": async () => {
    const u = await requireAdmin();
    if (!can.legal(u)) redirect("/admin/legal-wing");
    const on = await legalMoreOn();
    const canEdit = on && legalFilings(u);
    const all = on ? await listPapers() : [];
    const have = new Set(all.map((p) => p.starter));
    return {
      on,
      canEdit,
      starters: canEdit ? legalStarters.filter((p) => !have.has(p.key)).length : 0,
      papers: all.filter((p) => canEdit || p.approvedAt).sort((a, b) => a.title.en.localeCompare(b.title.en)).map((p) => ({ ...p, sources: canEdit ? p.sources : [] })),
    };
  },

  /** One week of the wing's work in numbers, for the founder and for a legal head's own area. No names and no case details. */
  "admin.legalreport": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (u.role !== "founder" && u.role !== "legal_head") redirect("/admin/legal-wing");
    const on = await legalOn();
    const today = dayIST();
    const thisWeek = mondayOf(today);
    const asked = q.get("week") ?? "";
    const valid = /^\d{4}-\d\d-\d\d$/.test(asked) && !Number.isNaN(Date.parse(asked)) && asked >= "2026-01-01" && asked <= today;
    const from = valid ? mondayOf(asked) : thisWeek;
    const to = addDays(from, 6);
    const current = from === thisWeek;
    const during = (t?: string) => !!t && dayIST(t) >= from && dayIST(t) <= to;
    const cases = (on ? await listCases() : []).filter((c) => legalManage(u, c));
    const openAtEnd = (c: CaseHead) => dayIST(c.createdAt) <= to && (isOpen(c) || (!!c.closedAt && dayIST(c.closedAt) > to));
    const byDistrict = !!(u.scopeZone || u.scopeDistrict);
    const count = (list: CaseHead[]) => ({
      calls: list.filter((c) => during(c.callAt)).length,
      closed: list.filter((c) => c.status === "closed" && during(c.closedAt)).length,
      refused: list.filter((c) => c.status === "refused" && during(c.closedAt)).length,
      open: list.filter(openAtEnd).length,
      late: list.filter((c) => waits(c)?.late).length,
    });
    const areas = [...new Set(cases.map((c) => (byDistrict ? c.district : zoneOf(c.district) ?? c.state)))]
      .map((name) => ({ name, ...count(cases.filter((c) => (byDistrict ? c.district : zoneOf(c.district) ?? c.state) === name)) }))
      .filter((a) => a.calls + a.closed + a.refused + a.open > 0)
      .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
    // A step counts once it is done or its time is over.
    const steps = cases.filter((c) => during(c.callAt) && c.status !== "refused").flatMap((c) => clocks(c)).filter((k) => k.due && (k.done || Date.parse(k.due) < Date.now()));
    const speed = (["calledBack", "reached", "court"] as const).map((key) => {
      const all = steps.filter((k) => k.key === key);
      return { key, all: all.length, onTime: all.filter((k) => k.done && k.done <= k.due!).length };
    });
    const costs = cases.flatMap((c) => c.costs ?? []);
    const sum = (list: typeof costs) => list.reduce((n, x) => n + x.amount, 0);
    const cards = new Map((await listLawyers()).map((l) => [l.id, l]));
    const lawyers = await read((db) => db.admins.filter((a) => a.active && a.role === "lawyer" && (u.role === "founder" || lawyerInArea(u, a))).map((a) => cards.get(a.id)));
    return {
      on,
      from,
      to,
      current,
      next: current ? undefined : addDays(from, 7),
      previous: addDays(from, -7),
      area: areaOf(u) || "Whole wing",
      byDistrict,
      total: count(cases),
      dates: current ? cases.filter((c) => isOpen(c) && c.nextDate && c.nextDate >= today && daysTo(c.nextDate, today) <= 7).length : undefined,
      areas,
      speed,
      costs: { asked: sum(costs.filter((x) => during(x.at))), approved: sum(costs.filter((x) => x.status !== "refused" && during(x.decidedAt))), paid: sum(costs.filter((x) => during(x.paidAt))) },
      lawyers: { all: lawyers.length, unchecked: lawyers.filter((l) => !l?.checkedAt).length, trained: lawyers.filter((l) => l?.training.some((t) => t.day >= from && t.day <= to)).length },
    };
  },
};
