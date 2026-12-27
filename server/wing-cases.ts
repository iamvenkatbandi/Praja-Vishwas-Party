import { inScope } from "./auth";
import { audit, newId, now, read, tx, type AdminUser, type DB } from "./db";
import { MAX_PROOF, proofType } from "./legal";
import { NO, holdsPrivate, nextIn, s, type WingResult } from "./wing-forms";
import { dayIST } from "@/lib/legal";
import type { Grievance } from "@/lib/types";
import { mobileSchema } from "@/lib/validation";
import { PRIVATE_NUMBER, answerKinds, wingOpen, type AnswerKind, type WingAccess, type WingCase, type WingState } from "@/lib/wing-work";

/*
 * What happens to a problem after it is written down, the same in every wing: give, diary, answer, close, open again, files, and
 * forgetting a person. Every change checks the person's access to that record again while it is locked.
 * The audit log gets the number of the record and the kind of change, never what was written.
 */

const CLOSED = "This record is closed. Open it again first.";

export function wingCases<C extends WingCase>(wing: {
  key: string; // in the audit log: "farmers.give"
  name: string; // "Farmers' Wing"
  prefix: string; // FW, for FW-00001
  counter: "farmers" | "students" | "youth" | "professionals" | "women" | "workers" | "traders";
  store: {
    get(id: string): Promise<C | null>;
    put(c: C): Promise<void>;
    update(id: string, change: (c: C) => string | void): Promise<{ error: string } | { record: C }>;
    storeFile(id: string, type: string, data: Buffer): Promise<string>;
    deleteFile(id: string): Promise<void>;
  };
  me: () => Promise<AdminUser | null>;
  rules: Pick<WingAccess<C>, "access" | "manage" | "canHold">;
  placeRole: AdminUser["role"];
  isClosed: (c: C) => boolean;
  /** The title that stays after a person's details are removed, and the fields of this wing that go too. */
  forget: (c: C) => Partial<C> & { title: string };
  /** Why a record cannot be closed yet, or cannot take a file. */
  mayClose?: (c: C) => string | void;
  noFile?: (c: C) => string | void;
  /** What else this wing notes when a record is closed or opened again. */
  onClose?: (c: C) => void;
  onReopen?: (c: C) => void;
}) {
  const { store, me, rules } = wing;
  const log = (u: AdminUser, action: string, target: string) => tx((db) => audit(db, { actor: u.email, action: `${wing.key}.${action}`, target }));
  const line = (c: C, u: AdminUser, text: string) => void c.diary.unshift({ id: newId(), at: now(), by: u.name, text });

  /** Changes a problem after checking the person's access. */
  async function change(fd: FormData, need: "desk" | "full" | "manage", action: string, edit: (c: C, u: AdminUser) => string | void, closedToo = false): Promise<WingResult> {
    const u = await me();
    if (!u) return { error: NO };
    const r = await store.update(s(fd, "id", 40), (c) => {
      const access = rules.access(u, c);
      if (need === "manage" ? !rules.manage(u, c) : need === "full" ? access !== "full" : !access) return NO;
      if (!closedToo && !wingOpen(c)) return CLOSED;
      const error = edit(c, u);
      if (error) return error;
      c.updatedAt = now();
    });
    if ("error" in r) return r;
    await log(u, action, r.record.caseNo);
    return { ok: true };
  }

  const nextNo = (u: AdminUser, action: string) => tx((db) => {
    const no = `${wing.prefix}-${String((db.counters[wing.counter] = (db.counters[wing.counter] ?? 0) + 1)).padStart(5, "0")}`;
    audit(db, { actor: u.email, action: `${wing.key}.${action}`, target: no });
    return no;
  });

  /** Gives the work to a login of the area, to a local leader, or to both. A next date is always set. */
  async function give(fd: FormData): Promise<WingResult> {
    const holderId = s(fd, "holderId", 40);
    const localName = s(fd, "localName", 100);
    const localMobile = mobileSchema.safeParse(s(fd, "localMobile", 20));
    if (!holderId && !localName) return { error: "Choose a person, or write the local leader who goes there." };
    if (localName && !localMobile.success) return { error: "Write the local leader's 10-digit mobile number." };
    if (holdsPrivate(fd, "localName", "nextWhat")) return { error: PRIVATE_NUMBER };
    const next = nextIn(fd);
    if ("error" in next) return next;
    if (!next.day) return { error: "Set the next date." };
    const holder = await read((db) => db.admins.find((a) => a.id === holderId && a.active));
    return change(fd, "desk", "give", (c, u) => {
      if (holderId && !(holder && rules.canHold(holder, c))) return "Choose a person from the list.";
      if (c.holderId !== holder?.id) line(c, u, holder ? `Given to ${holder.name}.` : "Taken back from the login that had it.");
      if (localName && localName !== c.localName) line(c, u, `Local leader who goes there: ${localName}.`);
      c.holderId = holder?.id;
      c.localName = localName || undefined;
      c.localMobile = localName ? localMobile.data : undefined;
      if (!c.constituency && holder?.role === wing.placeRole && holder.scopeDistrict === c.district) c.constituency = holder.scopeConstituency;
      if (c.status === "new") c.status = "given";
      c.nextDate = next.day;
      c.nextWhat = s(fd, "nextWhat", 160) || undefined;
    });
  }

  /** One line in the diary, with the next date if there is one. */
  async function addLine(fd: FormData): Promise<WingResult> {
    const text = s(fd, "text", 1000);
    if (!text) return { error: "Write what was done." };
    if (holdsPrivate(fd, "text", "nextWhat")) return { error: PRIVATE_NUMBER };
    const next = nextIn(fd);
    if ("error" in next) return next;
    return change(fd, "desk", "diary", (c, u) => {
      line(c, u, text);
      if (next.day) {
        c.nextDate = next.day;
        c.nextWhat = s(fd, "nextWhat", 160) || undefined;
      }
      if (c.status === "given" && rules.access(u, c) === "full") c.status = "active";
    });
  }

  /** Writes the answer: what the office, bank or college said, even when it is no. */
  async function answer(fd: FormData): Promise<WingResult> {
    const kind = s(fd, "kind", 10) as AnswerKind;
    const text = s(fd, "text", 1000);
    if (!Object.hasOwn(answerKinds, kind) || !text) return { error: "Choose the result and write the answer." };
    if (holdsPrivate(fd, "text")) return { error: PRIVATE_NUMBER };
    return change(fd, "full", "answer", (c, u) => {
      c.answer = { kind, text, at: now(), by: u.name };
      c.status = "active";
      line(c, u, `Answer written: ${answerKinds[kind]}.`);
    });
  }

  /** Closes a record after the person was told. If it came from the Grievance desk, the ticket gets the answer too. */
  async function close(fd: FormData): Promise<WingResult> {
    if (s(fd, "told", 5) !== "on") return { error: "Tell the person the answer first, then tick the box." };
    let done: C | undefined;
    const r = await change(fd, "full", "close", (c, u) => {
      if (!c.answer) return "Write the answer first.";
      const wait = wing.mayClose?.(c);
      if (wait) return wait;
      c.status = "closed";
      c.closedAt = now();
      c.nextDate = c.nextWhat = undefined;
      line(c, u, "The person was told the answer. Closed.");
      wing.onClose?.(c);
      done = c;
    });
    if ("ok" in r && done?.ticketNo) {
      const { ticketNo, caseNo, answer: a } = done;
      const closed = wing.isClosed(done);
      await tx((db) => {
        const g = db.grievances.find((x) => x.ticketNo === ticketNo);
        if (!g) return;
        g.status = a!.kind === "yes" ? "resolved" : "closed";
        // The answer of a closed record stays there: the Grievance desk can read the ticket.
        if (!closed) g.publicUpdate = a!.text;
        g.notes.unshift({ at: now(), by: wing.name, text: `${caseNo} is closed.` });
        g.updatedAt = now();
      });
    }
    return r;
  }

  const reopen = (fd: FormData): Promise<WingResult> =>
    change(fd, "manage", "reopen", (c, u) => {
      if (wingOpen(c)) return "This record is open.";
      if (c.erasedAt) return "The person's details were removed, so it stays closed.";
      c.status = c.holderId || c.localName ? "active" : "new";
      c.answer = c.closedAt = undefined;
      c.nextDate = dayIST();
      c.nextWhat = undefined;
      line(c, u, "Opened again.");
      wing.onReopen?.(c);
    }, true);

  /** Removes everything about the person when they ask for it. The number stays, for the monthly count. */
  async function erase(fd: FormData): Promise<WingResult> {
    let files: string[] = [];
    const r = await change(fd, "manage", "erase", (c, u) => {
      files = c.files.map((f) => f.id);
      const t = now();
      Object.assign(c, { name: "", mobile: "", summary: "", village: undefined, localName: undefined, localMobile: undefined, files: [], erasedAt: t, agreedAt: undefined, status: "closed", closedAt: c.closedAt ?? t, nextDate: undefined, nextWhat: undefined }, wing.forget(c));
      if (c.answer) c.answer.text = "";
      c.diary = [];
      line(c, u, "The person's details, the diary and the files were removed.");
    }, true);
    if ("ok" in r) await Promise.all(files.map(store.deleteFile));
    return r;
  }

  async function addFile(fd: FormData): Promise<WingResult> {
    const u = await me();
    const id = s(fd, "id", 40);
    const title = s(fd, "title", 120);
    const file = fd.get("file");
    if (!title) return { error: "Write what it is." };
    if (holdsPrivate(fd, "title")) return { error: PRIVATE_NUMBER };
    if (!(file instanceof File) || !file.size) return { error: "Choose a photo or PDF." };
    if (file.size > MAX_PROOF) return { error: "The file is bigger than 4 MB." };
    const c = u && (await store.get(id));
    if (!u || !c || rules.access(u, c) !== "full") return { error: NO };
    const no = wing.noFile?.(c);
    if (no) return { error: no };
    const data = Buffer.from(await file.arrayBuffer());
    const type = proofType(data);
    if (!type) return { error: "Only JPG, PNG or PDF files." };
    const fileId = await store.storeFile(id, type, data);
    const r = await change(fd, "full", "file", (x, by) => {
      if (x.files.length >= 40) return "This record already has 40 files.";
      x.files.unshift({ id: fileId, title, at: now(), by: by.name, type });
    });
    if ("error" in r) await store.deleteFile(fileId);
    return r;
  }

  async function removeFile(fd: FormData): Promise<WingResult> {
    const file = s(fd, "file", 40);
    const r = await change(fd, "manage", "file.remove", (c) => {
      if (!c.files.some((f) => f.id === file)) return "This file was not found.";
      c.files = c.files.filter((f) => f.id !== file);
    });
    if ("ok" in r) await store.deleteFile(file);
    return r;
  }

  /** The Grievance desk passes a complaint to the wing. The person keeps the same ticket number. The caller checked `u` may do it. */
  async function takeComplaint(fd: FormData, u: AdminUser, teName: string, stop: (state: WingState) => Promise<string | false>, own: Omit<C, keyof WingCase> & { title: string }): Promise<WingResult> {
    const id = s(fd, "id", 60);
    const g = await read((db) => db.grievances.find((x) => x.id === id));
    if (!g || !inScope(u, g)) return { error: "This complaint was not found." };
    if (g.passedTo) return { error: `Already passed: ${g.passedTo}.` };
    if (g.state !== "AP" && g.state !== "TG") return { error: "The wing works only in Andhra Pradesh and Telangana." };
    const stopped = await stop(g.state);
    if (stopped) return { error: stopped };
    const caseNo = await nextNo(u, "from_grievance");
    const find = (db: DB): Grievance | undefined => db.grievances.find((x) => x.id === id);
    // Marked first, so that two people cannot pass the same complaint twice.
    const taken = await tx((db) => {
      const x = find(db);
      if (!x || x.passedTo) return true;
      x.passedTo = caseNo;
      x.passedWing = wing.name;
      x.status = "forwarded";
      x.assignedTo = wing.name;
      x.publicUpdate ||= x.language === "te" ? `మీ సమస్యను మా ${teName} విభాగానికి పంపాం. వారు మీకు ఫోన్ చేస్తారు.` : `We have passed your problem to our ${wing.name}. They will call you.`;
      x.notes.unshift({ at: now(), by: u.name, text: `Passed to the ${wing.name} as ${caseNo}.` });
      x.updatedAt = now();
      return false;
    });
    if (taken) return { error: "Already passed by somebody else." };
    const t = now();
    const base: WingCase = {
      state: g.state, district: g.district, mandal: g.mandal || "Not given", village: g.village, id: newId(), caseNo, title: own.title, summary: g.description.slice(0, 2000),
      name: g.name, mobile: g.mobile, agreedAt: g.createdAt, ticketNo: g.ticketNo, status: "new",
      diary: [{ id: newId(), at: t, by: u.name, text: `Came from the Grievance desk, ticket ${g.ticketNo}. The person agreed on the website.` }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
    };
    try {
      await store.put({ ...base, ...own } as unknown as C);
    } catch (e) {
      await tx((db) => {
        const x = find(db);
        if (x) x.passedTo = x.passedWing = undefined;
      });
      throw e;
    }
    return { ok: true };
  }

  return { log, line, change, nextNo, give, addLine, answer, close, reopen, erase, addFile, removeFile, takeComplaint };
}
