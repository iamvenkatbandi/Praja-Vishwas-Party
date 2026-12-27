import { can, currentAdmin, requireAdmin } from "./auth";
import { newId, now, type AdminUser } from "./db";
import { wingCases } from "./wing-cases";
import { isLoss, newLoss, traderTypes, traderWaits, tradersAccess, tradersCanHold, tradersManage, type TraderCase, type TraderType } from "@/lib/traders";
import type { WingPlace } from "@/lib/wing-work";
import { wingStore, wingsOn } from "./wing-work";

/** The Traders' Wing's records. Who may see each is decided by tradersAccess in src/lib/traders.ts. */
export const traders = wingStore("traders");
export const tradersOn = () => wingsOn("traders");

/** A signed-in person of the wing, while its records can be kept. */
export async function tradersMe(): Promise<AdminUser | null> {
  const u = await requireAdmin();
  return can.traders(u) && (await tradersOn()) ? u : null;
}

/** What every wing does with a problem, for this wing. */
export const traderCases = wingCases<TraderCase>({
  key: "traders", name: "Traders' Wing", prefix: "TR", counter: "traders", me: tradersMe, placeRole: "traders_place",
  store: { get: (id) => traders.get("case", id), put: (c) => traders.put("case", c), update: (id, change) => traders.update("case", id, change), storeFile: traders.storeFile, deleteFile: traders.deleteFile },
  rules: { access: tradersAccess, manage: tradersManage, canHold: tradersCanHold },
  isClosed: () => false,
  forget: (c) => ({ title: traderTypes[c.type], others: [], business: undefined, due: undefined, loss: undefined }),
  mayClose: (c) => {
    if (!isLoss(c) || c.loss?.steps.claim) return;
    return c.type === "fraud" ? "Mark first that the bank answered in writing, or that the owner does not want to go on." : "Mark first that the claim or the request for help was sent, or that there is nothing to claim.";
  },
  // The days to help count from today, the 5 days of the Reserve Bank still from the payment.
  onReopen: (c) => void (c.loss &&= { ...c.loss, from: now() }),
});

export type TraderHead = Omit<TraderCase, "diary" | "files">;
export const listTraderCases = async (): Promise<TraderHead[]> => (await traders.list("case")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
export const traderWaitsNow = (c: TraderHead) => traderWaits({ ...c, answered: !!c.answer });

/** A new record for a call, before it is saved. */
export async function newTraderCase(u: AdminUser, type: TraderType, v: WingPlace & Pick<TraderCase, "title" | "summary" | "who" | "name" | "mobile">, text: string): Promise<TraderCase> {
  const t = now();
  return {
    ...v, id: newId(), caseNo: await traderCases.nextNo(u, "call"), type, others: [], loss: isLoss({ type }) ? newLoss() : undefined, agreedAt: t, status: "new",
    diary: [{ id: newId(), at: t, by: u.name, text }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  };
}

/** Open complaints that somebody took money in the party's name. Everybody but the Founder gets 0, also when there are some. */
export const moneyOpen = async (u: AdminUser) => (u.role === "founder" ? (await traders.list("money")).filter((m) => m.status === "open").length : 0);

/** How many problems need this person now. */
export async function tradersWaiting(u: AdminUser): Promise<number> {
  if (!can.traders(u) || !(await tradersOn())) return 0;
  const cases = (await listTraderCases()).filter((c) => tradersAccess(u, c) && traderWaitsNow(c)).length;
  return cases + (await moneyOpen(u));
}

/** GET /api/admin/traders-files/:record/:file. Only for people who may open that record in full. */
export async function GET(_: Request, recordId: string, fileId: string) {
  const u = await currentAdmin();
  if (!u) return Response.json({ error: "signed_out" }, { status: 401 });
  const c = can.traders(u) && (await tradersOn()) ? await traders.get("case", recordId) : null;
  const f = c && tradersAccess(u, c) === "full" ? c.files.find((x) => x.id === fileId) : undefined;
  return traders.sendFile(f?.id ?? "", f && c ? `${c.caseNo} ${f.title}` : "");
}
