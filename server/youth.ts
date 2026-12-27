import { can, currentAdmin } from "./auth";
import type { AdminUser } from "./db";
import { youthAccess, youthWaits, type YouthCase } from "@/lib/youth";
import { wingStore, wingsOn } from "./wing-work";

/** The Youth Wing's records. Who may see each is decided by youthAccess in src/lib/youth.ts. */
export const youth = wingStore("youth");

export type YouthHead = Omit<YouthCase, "diary" | "files">;
export const listYouthCases = async (): Promise<YouthHead[]> => (await youth.list("case")).sort((a, b) => b.caseNo.localeCompare(a.caseNo));
export const youthWaitsNow = (c: YouthHead) => youthWaits({ ...c, answered: !!c.answer });

/** How many problems need this person now. */
export async function youthWaiting(u: AdminUser): Promise<number> {
  if (!can.youth(u) || !(await wingsOn())) return 0;
  return (await listYouthCases()).filter((c) => youthAccess(u, c) && youthWaitsNow(c)).length;
}

/** GET /api/admin/youth-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.youth(u) && (await wingsOn()) ? await youth.get("case", recordId) : null;
  const f = c && youthAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return youth.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
