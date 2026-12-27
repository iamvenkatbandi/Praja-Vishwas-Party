import { can, currentAdmin, requireAdmin } from "./auth";
import { newId, now, type AdminUser } from "./db";
import { wingCases } from "./wing-cases";
import { newAccident, workerTypes, workerWaits, workersAccess, workersCanHold, workersManage, type WorkerCase, type WorkerType } from "@/lib/workers";
import type { WingPlace } from "@/lib/wing-work";
import { wingStore, wingsOn } from "./wing-work";

/** The Workers' Wing's records. Who may see each is decided by workersAccess in src/lib/workers.ts. */
export const workers = wingStore("workers");
export const workersOn = () => wingsOn("workers");

/** A signed-in person of the wing, while its records can be kept. */
export async function workersMe(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.workers(u) && (await workersOn()) ? u : null;
}

/** What every wing does with a problem, for this wing. Kept here because the Youth Wing hands calls over with it. */
export const workerCases = wingCases<WorkerCase>({
  key: "workers", name: "Workers' Wing", prefix: "WK", counter: "workers", me: workersMe, placeRole: "workers_place",
  store: { get: (id) => workers.get("case", id), put: (c) => workers.put("case", c), update: (id, change) => workers.update("case", id, change), storeFile: workers.storeFile, deleteFile: workers.deleteFile },
  rules: { access: workersAccess, manage: workersManage, canHold: workersCanHold },
  isClosed: () => false,
  forget: (c) => ({ title: workerTypes[c.type], others: [], employer: undefined, accident: undefined }),
  mayClose: (c) => (c.type === "accident" && !c.accident?.steps.claim ? "Mark first that the claim is sent, or that the family does not want one." : undefined),
  // The two years for the claim still count from the accident.
  onReopen: (c) => void (c.accident &&= { ...c.accident, from: now() }),
});

export type WorkerHead = Omit<WorkerCase, "diary" | "files">;
export const listWorkerCases = async (): Promise<WorkerHead[]> => (await workers.list("case")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export const workerWaitsNow = (c: WorkerHead) => workerWaits({ ...c, answered: !!c.answer });

/** A new record for a call, before it is saved. */
export async function newWorkerCase(u: AdminUser, type: WorkerType, v: WingPlace & Pick<WorkerCase, "title" | "summary" | "who" | "name" | "mobile">, text: string): Promise<WorkerCase> {
  const t = now();
  return {
    ...v, id: newId(), caseNo: await workerCases.nextNo(u, "call"), type, others: [], accident: type === "accident" ? newAccident() : undefined, agreedAt: t, status: "new",
    diary: [{ id: newId(), at: t, by: u.name, text }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
}

/** How many problems need this person now. */
export async function workersWaiting(u: AdminUser): Promise<number> {
  if (!can.workers(u) || !(await workersOn())) return 0;
  return (await listWorkerCases()).filter((c) => workersAccess(u, c) && workerWaitsNow(c)).length;
}

/** GET /api/admin/workers-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.workers(u) && (await workersOn()) ? await workers.get("case", recordId) : null;
  const f = c && workersAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return workers.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
