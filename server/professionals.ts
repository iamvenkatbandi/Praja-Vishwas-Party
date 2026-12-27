import { can, currentAdmin } from "./auth";
import type { AdminUser } from "./db";
import { proAccess, proWaits, type ProCase } from "@/lib/professionals";
import { wingStore, wingsOn } from "./wing-work";

/** The Professionals' Wing's records. Who may see each is decided by proAccess in src/lib/professionals.ts. */
export const professionals = wingStore("professionals");
export const prosOn = () => wingsOn("professionals");

export type ProHead = Omit<ProCase, "diary" | "files">;
export const listProCases = async (): Promise<ProHead[]> => (await professionals.list("case")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export const proWaitsNow = (c: ProHead) => proWaits({ ...c, answered: !!c.answer });

/** How many questions need this person now. */
export async function professionalsWaiting(u: AdminUser): Promise<number> {
  if (!can.professionals(u) || !(await prosOn())) return 0;
  return (await listProCases()).filter((c) => proAccess(u, c) && proWaitsNow(c)).length;
}

/** GET /api/admin/professionals-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.professionals(u) && (await prosOn()) ? await professionals.get("case", recordId) : null;
  const f = c && proAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return professionals.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
