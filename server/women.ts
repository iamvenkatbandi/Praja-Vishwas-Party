import { can, currentAdmin } from "./auth";
import { read, type AdminUser } from "./db";
import { inWomenArea, womenAccess, womenWaits, type WomenCase } from "@/lib/women";
import type { WingPlace } from "@/lib/wing-work";
import { wingStore, wingsOn } from "./wing-work";

/** The Women's Wing's records. Who may see each is decided by womenAccess in src/lib/women.ts. */
export const women = wingStore("women");
export const womenOn = () => wingsOn("women");

export type WomenHead = Omit<WomenCase, "diary" | "files">;
export const listWomenCases = async (): Promise<WomenHead[]> => (await women.list("case")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export const womenWaitsNow = (c: WomenHead) => womenWaits({ ...c, answered: !!c.answer });

type Area = Pick<WingPlace, "state" | "district" | "constituency">;
/** Private help needs a trained woman: without a Safety in-charge for the place, no name is written down there. */
export const noSafety = (p: Area): Promise<string | undefined> =>
  read((db) => (db.admins.some((a) => a.active && a.role === "women_safety" && inWomenArea(a, p)) ? undefined
    : "No Safety in-charge works in this area yet, so private help cannot take a name here. Give her these numbers now: 112 in danger, 181 day and night, and the One Stop Centre of the district."));

/** How many problems need this person now. */
export async function womenWaiting(u: AdminUser): Promise<number> {
  if (!can.women(u) || !(await womenOn())) return 0;
  return (await listWomenCases()).filter((c) => womenAccess(u, c) && womenWaitsNow(c)).length;
}

/** GET /api/admin/women-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.women(u) && (await womenOn()) ? await women.get("case", recordId) : null;
  const f = c && womenAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return women.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
