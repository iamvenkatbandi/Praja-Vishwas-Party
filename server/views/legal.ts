import { can, inScope, requireAdmin } from "../auth";
import { audit, read, tx, type AdminUser, type DB } from "../db";
import { notFound, redirect } from "../http";
import { getRecord, legalOn, listCases, listFilings, type CaseHead } from "../legal";
import { dayIST, daysTo, inLegalArea, isEmergency, isOpen, legalAccess, legalFilings, legalManage, waitsFor } from "@/lib/legal";

/* Data for the Legal Wing's work page. What a person may see of each case is decided by legalAccess. */

const legalStaff = (db: DB) => db.admins.filter((a) => can.legal(a));
/** The number to call a member of staff on: the one on the account, or on their own member record. */
const phoneOf = (db: DB, a?: AdminUser) => a && (a.mobile || db.members.find((m) => m.id === a.memberId)?.mobile);
const areaOf = (a: AdminUser) => a.scopeDistrict || a.scopeZone || a.scopeState || "";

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
    return read((db) => ({
      on,
      numbersOnly,
      numbers,
      canAdd: on && can.addLegal(u),
      canFile: on && legalFilings(u),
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
    return read((db) => {
      const person = (id?: string) => {
        const a = db.admins.find((x) => x.id === id);
        return a && { id: a.id, name: a.name, mobile: phoneOf(db, a), active: a.active };
      };
      // Nearest first: the same district, then the same zone or state.
      const near = (a: AdminUser) => (a.scopeDistrict === c.district ? 0 : a.scopeDistrict ? 3 : a.scopeState === c.state && inLegalArea(a, c) ? 1 : 2);
      const { diary, proof, result, lawyerId, standInId, helperIds, ...head } = c;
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
        factId: fact && can.factCheck(u) ? fact.id : undefined,
        staff: full
          ? legalStaff(db).filter((a) => a.active && a.role !== "legal_helpline" && a.role !== "founder").sort((a, b) => near(a) - near(b) || a.name.localeCompare(b.name))
              .map((a) => ({ id: a.id, name: a.name, area: areaOf(a), near: near(a) <= 1 }))
          : [],
      };
    });
  },
};
