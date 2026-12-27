import { z } from "zod";
import { requireAdmin } from "../auth";
import { audit, newId, now, tx } from "../db";
import { professionals } from "../professionals";
import { NO, holdsPrivate, keys, s, type WingResult } from "../wing-forms";
import { passRules, passTargets } from "../wing-pass";
import { moveCase, wingsOn } from "../wing-work";
import { proTypes, type ProCase } from "@/lib/professionals";
import type { StudentCase } from "@/lib/students";
import { passWings } from "@/lib/wing-pass";
import { PRIVATE_NUMBER, wingOpen, type WingCase } from "@/lib/wing-work";

/* Between the wings: a problem that came to the wrong wing, and a question for an expert. */

const wingIn = (fd: FormData, k: string) => z.enum(keys(passWings)).safeParse(s(fd, k, 20)).data;
const typeOf = (c: WingCase) => (c as WingCase & { type: string }).type;

/** Moves an open problem to the wing it belongs to. The person agreed, and keeps the same number. */
export async function passToWing(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  const from = wingIn(fd, "from");
  const to = wingIn(fd, "to");
  if (!from || !passRules[from].may(u) || !(await wingsOn(from))) return { error: NO };
  if (!to || !(await passTargets(from)).includes(to)) return { error: "Choose the wing." };
  const type = s(fd, "type", 20);
  if (!Object.hasOwn(passWings[to].types, type)) return { error: "Choose what the problem is about." };
  if (s(fd, "told", 5) !== "on") return { error: "Tell the person first, then tick the box." };
  const id = s(fd, "id", 40);
  const before = await passRules[from].get(id);
  if (!before || !passRules[from].access(u, before)) return { error: NO };
  const target = passRules[to];
  if (target.paused.includes(type) && (await target.electionOn(before.state))) return { error: `Election time is on in this state. The ${passWings[to].name} takes no names for this until it is over. Tell the person which office to go to.` };
  const stop = await target.stop?.(type, before);
  if (stop) return { error: stop };
  const r = await moveCase(from, to, id, u.name, (c) => {
    if (!passRules[from].access(u, c) || passWings[from].closed.includes(typeOf(c))) return NO;
    if (!wingOpen(c)) return "This record is closed. Open it again first.";
    if (c.answer) return "The answer is written already. Tell the person and close it.";
    if ((c as ProCase).asked) return "Another wing asked this. Answer that wing instead.";
    if ((c as StudentCase).others?.length) return "This record has more than one person, so it stays in this wing.";
    const t = now();
    // Only what every wing keeps goes along, with the first fields of the new wing.
    const { state, district, constituency, mandal, village, caseNo, title, summary, name, mobile, agreedAt, ticketNo, diary, files, createdAt, createdBy } = c;
    const shut = passWings[to].closed.includes(type);
    return {
      id, state, district, constituency, mandal: mandal || (to === "farmers" ? "Not given" : ""), village, caseNo, summary, name, mobile, agreedAt, ticketNo, files, createdAt, createdBy,
      // A closed record has no title of its own, so that nothing about it can show in a list.
      title: shut ? passWings[to].types[type] : title,
      status: "new", updatedAt: t,
      diary: [{ id: newId(), at: t, by: u.name, text: `Passed from the ${passWings[from].name} to the ${passWings[to].name}. The person agreed, and keeps the number ${caseNo}.` }, ...diary],
      ...target.own(type),
    } as WingCase;
  });
  if ("error" in r) return r;
  const { caseNo, ticketNo } = r.record;
  await tx((db) => {
    audit(db, { actor: u.email, action: `${from}.pass`, target: caseNo, detail: passWings[to].name });
    const g = ticketNo && db.grievances.find((x) => x.ticketNo === ticketNo);
    if (!g) return;
    g.passedWing = g.assignedTo = passWings[to].name;
    g.notes.unshift({ at: now(), by: passWings[from].name, text: `${caseNo} went on to the ${passWings[to].name}.` });
    g.updatedAt = now();
  });
  // Most people cannot open the record in its new wing.
  return { ok: true, id: target.may(u) && target.access(u, r.record) ? id : undefined };
}

/** Asks the Professionals' Wing for an expert. The person's name and number stay in the first wing. */
export async function askExpert(fd: FormData): Promise<WingResult> {
  const u = await requireAdmin();
  const from = wingIn(fd, "from");
  if (!from || from === "professionals" || !passRules[from].may(u) || !(await wingsOn(from)) || !(await wingsOn("professionals"))) return { error: NO };
  const type = z.enum(keys(proTypes)).safeParse(s(fd, "type", 20));
  const title = s(fd, "title", 120);
  if (!type.success) return { error: "Choose what the question is about." };
  if (title.length < 3) return { error: "Write the question in a few words." };
  if (holdsPrivate(fd, "title", "summary")) return { error: PRIVATE_NUMBER };
  const id = s(fd, "id", 40);
  const c = await passRules[from].get(id);
  if (!c || !passRules[from].access(u, c) || passWings[from].closed.includes(typeOf(c))) return { error: NO };
  if (!wingOpen(c)) return { error: "This record is closed. Open it again first." };
  const t = now();
  const caseNo = await tx((db) => {
    const no = `PW-${String((db.counters.professionals = (db.counters.professionals ?? 0) + 1)).padStart(5, "0")}`;
    audit(db, { actor: u.email, action: `${from}.ask_expert`, target: c.caseNo, detail: no });
    return no;
  });
  await professionals.put("case", {
    id: newId(), caseNo, state: c.state, district: c.district, constituency: c.constituency, mandal: c.mandal, village: undefined, type: type.data, who: "self", title, summary: s(fd, "summary", 2000),
    name: u.name, mobile: u.mobile ?? "", asked: { wing: from, id, caseNo: c.caseNo }, status: "new",
    diary: [{ id: newId(), at: t, by: u.name, text: `The ${passWings[from].name} asks this for ${c.caseNo}. The person's name and number stay there.` }], files: [], createdAt: t, createdBy: u.name, updatedAt: t,
  });
  await passRules[from].addLine(id, u.name, `Asked the Professionals' Wing for an expert: ${caseNo}. The answer will come into this diary.`);
  return { ok: true };
}
