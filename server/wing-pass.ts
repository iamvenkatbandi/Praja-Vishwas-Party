import { can } from "./auth";
import { newId, now, type AdminUser } from "./db";
import { farm } from "./farmers";
import { professionals } from "./professionals";
import { students } from "./students";
import { wingsOn } from "./wing-work";
import { noSafety, women } from "./women";
import { traders } from "./traders";
import { workers } from "./workers";
import { youth } from "./youth";
import { farmAccess, inFarmArea, pausedTypes, type FarmCase } from "@/lib/farmers";
import { inProArea, proAccess, proPaused, type ProCase } from "@/lib/professionals";
import { inStudentArea, studentAccess, studentPaused, type StudentCase } from "@/lib/students";
import { inYouthArea, youthAccess, youthPaused, type YouthCase } from "@/lib/youth";
import { inWomenArea, isWomenPrivate, newCare, womenAccess, womenPaused, type WomenCase, type WomenType } from "@/lib/women";
import { inWorkersArea, isAccident, newAccident, workersAccess, workersPaused, type WorkerCase, type WorkerType } from "@/lib/workers";
import { inTradersArea, isLoss, newLoss, tradersAccess, tradersPaused, type TraderCase, type TraderType } from "@/lib/traders";
import { passWings, type PassWing } from "@/lib/wing-pass";
import { electionKey, type WingCase, type WingPlace, type WingState } from "@/lib/wing-work";

/* What the server needs to pass a problem from one wing to another. The words and names are in src/lib/wing-pass.ts. */

type Access = "full" | "desk" | null;
type Area = Parameters<typeof inProArea>[1];
/** Each wing: who works there, what they may do with a record, the paused kinds, and its own fields for a record that comes from another wing. */
export const passRules: Record<PassWing, {
  may: (u: AdminUser) => boolean;
  access: (u: AdminUser, c: WingCase) => Access;
  inArea: (u: AdminUser, p: Area) => boolean;
  get: (id: string) => Promise<WingCase | null>;
  passed: () => ReturnType<typeof farm.list<"passed">>;
  addLine: (id: string, by: string, text: string) => Promise<boolean>;
  electionOn: (state: WingState) => Promise<boolean>;
  paused: string[];
  own: (type: string) => object;
  /** Why this wing cannot take the problem there now. */
  stop?: (type: string, place: WingPlace) => Promise<string | undefined>;
}> = {
  farmers: {
    may: can.farmers, access: (u, c) => farmAccess(u, c as FarmCase), inArea: inFarmArea, get: (id) => farm.get("case", id), passed: () => farm.list("passed"),
    addLine: async (id, by, text) => "record" in (await farm.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await farm.get("setting", electionKey(state)))?.on, paused: pausedTypes,
    own: (type) => ({ type, farmer: "owner", damage: type === "damage" ? { crop: "", cause: "", insured: "ask" } : undefined }),
  },
  students: {
    may: can.students, access: (u, c) => studentAccess(u, c as StudentCase), inArea: inStudentArea, get: (id) => students.get("case", id), passed: () => students.list("passed"),
    addLine: async (id, by, text) => "record" in (await students.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await students.get("setting", electionKey(state)))?.on, paused: studentPaused,
    own: (type) => ({ type, who: "ask", others: [] }),
  },
  youth: {
    may: can.youth, access: (u, c) => youthAccess(u, c as YouthCase), inArea: inYouthArea, get: (id) => youth.get("case", id), passed: () => youth.list("passed"),
    addLine: async (id, by, text) => "record" in (await youth.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await youth.get("setting", electionKey(state)))?.on, paused: youthPaused,
    own: (type) => ({ type, who: "ask" }),
  },
  professionals: {
    may: can.professionals, access: (u, c) => proAccess(u, c as ProCase), inArea: inProArea, get: (id) => professionals.get("case", id), passed: () => professionals.list("passed"),
    addLine: async (id, by, text) => "record" in (await professionals.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await professionals.get("setting", electionKey(state)))?.on, paused: proPaused,
    own: (type) => ({ type, who: "ask" }),
  },
  women: {
    may: can.women, access: (u, c) => womenAccess(u, c as WomenCase), inArea: inWomenArea, get: (id) => women.get("case", id), passed: () => women.list("passed"),
    addLine: async (id, by, text) => "record" in (await women.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await women.get("setting", electionKey(state)))?.on, paused: womenPaused,
    own: (type) => ({ type, who: "ask", others: [], care: isWomenPrivate({ type: type as WomenType }) ? newCare(now()) : undefined }),
    stop: async (type, place) => (isWomenPrivate({ type: type as WomenType }) ? noSafety(place) : undefined),
  },
  workers: {
    may: can.workers, access: (u, c) => workersAccess(u, c as WorkerCase), inArea: inWorkersArea, get: (id) => workers.get("case", id), passed: () => workers.list("passed"),
    addLine: async (id, by, text) => "record" in (await workers.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await workers.get("setting", electionKey(state)))?.on, paused: workersPaused,
    own: (type) => ({ type, who: "ask", others: [], accident: isAccident({ type: type as WorkerType }) ? newAccident(now()) : undefined }),
  },
  traders: {
    may: can.traders, access: (u, c) => tradersAccess(u, c as TraderCase), inArea: inTradersArea, get: (id) => traders.get("case", id), passed: () => traders.list("passed"),
    addLine: async (id, by, text) => "record" in (await traders.update("case", id, (c) => void c.diary.unshift({ id: newId(), at: now(), by, text }))),
    electionOn: async (state) => !!(await traders.get("setting", electionKey(state)))?.on, paused: tradersPaused,
    own: (type) => ({ type, who: "ask", others: [], loss: isLoss({ type: type as TraderType }) ? newLoss(now()) : undefined }),
  },
};

/** The wings a problem can go to from here: those whose records can be kept already. */
export async function passTargets(from: PassWing): Promise<PassWing[]> {
  const on = await Promise.all((Object.keys(passWings) as PassWing[]).map(async (w) => ((await wingsOn(w)) ? w : null)));
  return on.filter((w) => w !== null && w !== from) as PassWing[];
}

/** Problems of the person's area that went to another wing, newest first: only the number and where it is now. */
export async function passedOn(from: PassWing, u: AdminUser) {
  return (await passRules[from].passed()).filter((x) => passRules[from].inArea(u, x as Area)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200)
    .map(({ id, caseNo, to, at }) => ({ id, caseNo, to, at }));
}

/** Writes the answer of an expert into the record of the wing that asked, also when that record moved to another wing since. */
export async function tellAsker(asked: NonNullable<ProCase["asked"]>, by: string, text: string) {
  let wing: PassWing | undefined = asked.wing;
  for (let i = 0; wing && i < 4; i++) {
    if (await passRules[wing].addLine(asked.id, by, text)) return;
    wing = (await passRules[wing].passed()).find((x) => x.id === asked.id)?.to;
  }
}
