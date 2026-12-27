import { can, currentAdmin } from "./auth";
import type { AdminUser } from "./db";
import { farmAccess, farmWaits, nextClock, type FarmCase } from "@/lib/farmers";
import { wingStore, wingsOn } from "./wing-work";

/** The Farmers' Wing's records. Who may see each is decided by farmAccess in src/lib/farmers.ts. */
export const farm = wingStore("farmers");

export type FarmHead = Omit<FarmCase, "diary" | "files">;
export const listFarmCases = async (): Promise<FarmHead[]> => (await farm.list("case")).sort((a, b) => b.caseNo.localeCompare(a.caseNo));
export const waitsNow = (c: FarmHead) => farmWaits({ ...c, answered: !!c.answer });
/** A damaged field that nobody visited, or an insured loss that is not reported yet. */
export const isUrgent = (c: FarmHead) => !!nextClock({ ...c, answered: !!c.answer });

/** How many problems need this person now. */
export async function farmersWaiting(u: AdminUser): Promise<number> {
  if (!can.farmers(u) || !(await wingsOn())) return 0;
  return (await listFarmCases()).filter((c) => farmAccess(u, c) && (isUrgent(c) || waitsNow(c))).length;
}

/** GET /api/admin/farmers-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.farmers(u) && (await wingsOn()) ? await farm.get("case", recordId) : null;
  const f = c && farmAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return farm.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
