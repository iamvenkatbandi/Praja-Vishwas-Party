import { can, requireAdmin } from "../auth";
import { read } from "../db";
import { notFound, redirect } from "../http";
import { getRecord, legalElectionsOn, listCandidates, listPollCalls } from "../legal";
import { candidateSources } from "@/content/legal-elections";
import { legalManage } from "@/lib/legal";
import { candidateWaits, managePollCall, paperReady, papersReady, seeCandidate, seePollCall } from "@/lib/legal-elections";
import { phoneOf, staffNear } from "./legal";

/* Data for the Legal Wing's Elections tab. */

export const legalElectionViews = {
  "admin.legalelections": async () => {
    const u = await requireAdmin();
    if (!can.legal(u)) redirect("/admin/legal-wing");
    const on = await legalElectionsOn();
    const candidates = (await listCandidates()).filter((c) => seeCandidate(u, c));
    const calls = (await listPollCalls()).filter((c) => seePollCall(u, c));
    // One list of lawyers, nearest first, for each district that has an open call.
    const districts = new Map(calls.filter((c) => !c.doneAt && managePollCall(u, c)).map((c) => [c.district, c]));
    const staff = Object.fromEntries(await Promise.all([...districts].map(async ([d, { state, district }]) => [d, await staffNear({ state, district })] as const)));
    return read((db) => {
      const person = (id?: string) => {
        const a = db.admins.find((x) => x.id === id);
        return a && { id: a.id, name: a.name, mobile: phoneOf(db, a) };
      };
      return {
        on,
        helpline: u.role === "legal_helpline",
        canAdd: on && (u.role === "founder" || u.role === "legal_head"),
        canCall: on && can.addLegal(u),
        staff,
        candidates: candidates
          .sort((a, b) => Number(!!a.filedAt) - Number(!!b.filedAt) || (a.lastDay ?? "9").localeCompare(b.lastDay ?? "9") || a.name.localeCompare(b.name))
          .map((c) => ({
            id: c.id, name: c.name, election: c.election, seat: c.seat, state: c.state, district: c.district, lastDay: c.lastDay, filedAt: c.filedAt,
            ready: c.papers.filter(paperReady).length, papers: c.papers.length, waits: candidateWaits(c), lawyers: c.lawyerIds.map((id) => person(id)?.name).filter((x) => x !== undefined),
          })),
        calls: calls.sort((a, b) => a.at.localeCompare(b.at)).map(({ lawyerId, ...c }) => ({ ...c, lawyer: person(lawyerId), manage: managePollCall(u, c) })),
      };
    });
  },

  "admin.legalcandidate": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.legal(u) || !(await legalElectionsOn())) redirect("/admin/legal-wing/elections");
    const c = await getRecord("candidate", q.get("id") ?? "");
    if (!c || !seeCandidate(u, c)) notFound();
    const manage = legalManage(u, c);
    const staff = manage ? await staffNear(c) : [];
    const { lawyerIds, papers, ...head } = c;
    return read((db) => ({
      c: head,
      manage,
      checker: lawyerIds.includes(u.id),
      ready: papersReady(c),
      waits: candidateWaits(c),
      staff,
      sources: candidateSources[c.election],
      lawyers: lawyerIds.map((id) => {
        const a = db.admins.find((x) => x.id === id);
        return { id, name: a?.name ?? "Login removed", mobile: phoneOf(db, a), active: !!a?.active };
      }),
      papers: papers.map((p) => ({ id: p.id, text: p.text, problem: p.problem, ready: paperReady(p), ok: p.ok.map((o) => o.byId), mine: p.ok.some((o) => o.byId === u.id) })),
    }));
  },
};
