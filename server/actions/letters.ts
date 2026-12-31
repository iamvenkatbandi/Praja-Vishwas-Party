import { tx, audit, now, newId, type AdminUser, type Committee, type CommitteeSeat, type Letter, type LetterHead, type LetterTable, type LetterTe } from "../db";
import { committeeNameTe, personHead, seatTe, unitHead } from "@/lib/org-te";
import { roleLabels } from "../auth";
import { states } from "@/lib/places";
import { unitLabels } from "@/lib/org-labels";
import { ETHICS } from "@/lib/org-plan";
import { requireAdmin, can } from "../auth";

/* Letters on the party letterhead. The text is kept; the PDF is drawn again in the browser on each download. */

const s = (v: FormDataEntryValue | null, max = 200) => String(v || "").replace(/\r\n/g, "\n").trim().slice(0, max);

/** Reads the appointment table sent as JSON, keeping it to a sane size. */
function readTable(raw: string): LetterTable | undefined {
  try {
    const t = JSON.parse(raw) as LetterTable;
    if (!t || !Array.isArray(t.columns) || !Array.isArray(t.rows)) return undefined;
    const columns = t.columns.slice(0, 8).map((c) => ({ label: String(c?.label ?? "").slice(0, 60), width: Math.min(4, Math.max(1, Math.round(Number(c?.width) || 2))) }));
    if (!columns.length) return undefined;
    const rows = t.rows.slice(0, 300).map((r) => columns.map((_, i) => String((Array.isArray(r) ? r[i] : "") ?? "").slice(0, 300)));
    return { serial: !!t.serial, columns, rows };
  } catch {
    return undefined;
  }
}

type DB = Parameters<Parameters<typeof tx>[0]>[0];

function nextRef(db: DB, date: string) {
  db.counters.letter = (db.counters.letter || 0) + 1;
  return `PVP/${date.slice(0, 4)}/${String(db.counters.letter).padStart(4, "0")}`;
}

/**
 * Saves an appointment order for the person just put in a Party chart seat, signed by the staff member who
 * made the appointment, and links it to the seat. Nothing is sent to anyone: the team downloads it when ready.
 */
export function makeAppointmentLetter(db: DB, u: AdminUser, c: Committee, seat: CommitteeSeat): Letter {
  const t = now();
  const date = t.slice(0, 10);
  const m = seat.memberId ? db.members.find((x) => x.id === seat.memberId) : undefined;
  const unit = c.unitId ? db.units.find((x) => x.id === c.unitId) : undefined;
  const stateTe = (code?: string) => (code ? states[code as keyof typeof states]?.te ?? code : "");
  const stateName = (code?: string) => (code ? states[code as keyof typeof states]?.en ?? code : "");
  const district = m?.district || c.district || "";
  const state = stateName(m?.state || c.state);
  const where = c.unitId && unit ? `${c.name} (${unitLabels[unit.type]}: ${unit.name})` : c.name;
  // The Ethics Committee answers to the General Body, not to the leadership or to the person who signs the order.
  const ethics = c.key === ETHICS || c.under === ETHICS;
  const l: Letter = {
    id: newId(),
    kind: "appointment",
    refNo: nextRef(db, date),
    title: "APPOINTMENT ORDER",
    date,
    to: [seat.name, m?.memberNo && `Membership no. ${m.memberNo}`, [district, state].filter(Boolean).join(", ")].filter(Boolean).join("\n"),
    subject: `Appointment as ${seat.title}, ${c.name}`,
    body: `Praja Vishwas Party is pleased to appoint the member named below as ${seat.title} of ${where}, with immediate effect. ${ethics ? "This committee is independent and answers to the General Body. They will be fair to both sides, keep every complaint private" : "They will work under the guidance of the party leadership"} and follow the party's code of conduct.`,
    table: {
      serial: false,
      columns: [
        { label: "Name", width: 3 },
        { label: "Member no.", width: 2 },
        { label: "Position", width: 3 },
        { label: "Committee / Unit", width: 3 },
        { label: "District", width: 2 },
      ],
      rows: [[seat.name || "", seat.memberNo || "Not a member yet", seat.title, where, district || state || "All"]],
    },
    after: ethics ? "The appointee is requested to take charge at the earliest." : "The appointee is requested to take charge at the earliest and report to the undersigned.",
    closing: "Yours sincerely,",
    signName: u.name,
    signTitle: roleLabels[u.role],
    te: {
      to: [seat.name, m?.memberNo && `సభ్యత్వ నంబర్ ${m.memberNo}`, [district, stateTe(m?.state || c.state)].filter(Boolean).join(", ")].filter(Boolean).join("\n"),
      subject: `${committeeNameTe(c, unit)} ${seatTe(seat.title)} పదవికి నియామకం`,
      body: `ప్రజా విశ్వాస్ పార్టీ క్రింద పేర్కొన్న సభ్యులను ${committeeNameTe(c, unit)} ${seatTe(seat.title)} పదవికి తక్షణమే నియమిస్తున్నది. ${ethics ? "ఈ కమిటీ స్వతంత్రమైనది, జనరల్ బాడీకి మాత్రమే జవాబుదారీ. వారు ఇరుపక్షాలకు న్యాయంగా ఉంటూ, ప్రతి ఫిర్యాదును గోప్యంగా ఉంచి," : "వారు పార్టీ నాయకత్వ మార్గదర్శకత్వంలో పనిచేస్తూ,"} పార్టీ ప్రవర్తనా నియమావళిని పాటిస్తారు.`,
      after: ethics ? "నియమితులైనవారు వీలైనంత త్వరగా బాధ్యతలు స్వీకరించవలసిందిగా కోరుతున్నాము." : undefined,
    },
    // A wing or department's appointments go out on its own letterhead.
    head: c.kind === "wing" || c.kind === "department" ? unitHead(c, unit) : undefined,
    source: { committeeId: c.id, seatId: seat.id },
    createdBy: u.name,
    createdAt: t,
    updatedAt: t,
  };
  db.letters.unshift(l);
  seat.letterId = l.id;
  audit(db, { actor: u.email, action: "letter.create", target: l.refNo, detail: `${l.subject} (made on appointment)` });
  return l;
}

/** The Telugu version sent with te_* fields. Empty fields are left out, so the English is used for them. */
function readTe(fd: FormData, columns: number): LetterTe | undefined {
  const f = (k: string, max: number) => s(fd.get(`te_${k}`), max) || undefined;
  let cols: string[] | undefined;
  try {
    const raw = JSON.parse(String(fd.get("te_columns") || "null")) as unknown;
    if (Array.isArray(raw)) cols = raw.slice(0, columns).map((x) => String(x ?? "").slice(0, 60));
  } catch {
    cols = undefined;
  }
  const te: LetterTe = {
    title: f("title", 120), to: f("to", 1000), subject: f("subject", 300), body: f("body", 20000), after: f("after", 5000),
    closing: f("closing", 120), signName: f("signName", 120), signTitle: f("signTitle", 160),
    columns: cols?.some((x) => x.trim()) ? cols : undefined,
  };
  return Object.values(te).some(Boolean) ? te : undefined;
}

export type SaveLetterResult = { ok: true; id: string; refNo: string } | { ok: false; error: string };

export interface HeadOption {
  id: string; // "unit:<committee id>" or "person:<committee id>:<seat id>"
  group: string;
  label: string;
  head: LetterHead;
}

/**
 * Letterheads besides the party's own: one for each wing, department and committee (party-wide and local), and a personal one
 * for each person seated in the Party chart, ready as soon as they are seated.
 */
export function letterHeads(db: DB): HeadOption[] {
  const unitOf = (c: Committee) => (c.unitId ? db.units.find((x) => x.id === c.unitId) : undefined);
  const group = (c: Committee) => (c.kind === "wing" ? "Wings" : c.kind === "department" ? "Departments" : "Committees");
  const units: HeadOption[] = db.committees
    .slice()
    .sort((a, b) => ["Wings", "Departments", "Committees"].indexOf(group(a)) - ["Wings", "Departments", "Committees"].indexOf(group(b)) || Number(!!a.unitId) - Number(!!b.unitId) || a.order - b.order)
    .map((c) => ({ id: `unit:${c.id}`, group: group(c), label: c.name, head: unitHead(c, unitOf(c)) }));
  const people: HeadOption[] = db.committees.flatMap((c) =>
    c.seats
      .filter((seat) => seat.name?.trim())
      .map((seat) => ({ id: `person:${c.id}:${seat.id}`, group: "Appointed people", label: `${seat.name} · ${seat.title}, ${c.name}`, head: personHead(c, seat, unitOf(c)) })),
  );
  return [...units, ...people];
}

/** Creates a letter with the next reference number, or saves changes to one already kept. */
export async function saveLetter(fd: FormData): Promise<SaveLetterResult> {
  const u = await requireAdmin();
  if (!can.letters(u)) return { ok: false, error: "You cannot write letters." };
  const id = s(fd.get("id"), 60);
  const date = s(fd.get("date"), 10);
  const kind: Letter["kind"] = s(fd.get("kind"), 20) === "appointment" ? "appointment" : "letter";
  const table = kind === "appointment" ? readTable(String(fd.get("table") || "")) : undefined;
  const v = {
    kind,
    title: s(fd.get("title"), 120) || undefined,
    table,
    after: s(fd.get("after"), 5000) || undefined,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : now().slice(0, 10),
    to: s(fd.get("to"), 1000),
    subject: s(fd.get("subject"), 300),
    body: s(fd.get("body"), 20000),
    closing: s(fd.get("closing"), 120),
    signName: s(fd.get("signName"), 120),
    signTitle: s(fd.get("signTitle"), 160),
    te: undefined as LetterTe | undefined,
    head: undefined as LetterHead | undefined,
  };
  const headChoice = s(fd.get("head"), 120);
  v.te = readTe(fd, table?.columns.length ?? 0);
  if (kind === "letter" && !v.body) return { ok: false, error: "Write the letter before saving." };
  if (kind === "appointment" && !table?.rows.some((r) => r.some((c) => c.trim()))) return { ok: false, error: "Add at least one person to the table before saving." };
  return tx((db) => {
    const t = now();
    v.head = headChoice ? letterHeads(db).find((o) => o.id === headChoice)?.head : undefined;
    if (id) {
      const l = db.letters.find((x) => x.id === id);
      if (!l) return { ok: false as const, error: "That letter no longer exists." };
      Object.assign(l, v, { updatedBy: u.name, updatedAt: t });
      audit(db, { actor: u.email, action: "letter.update", target: l.refNo, detail: v.subject || v.title });
      return { ok: true as const, id: l.id, refNo: l.refNo };
    }
    const refNo = nextRef(db, v.date);
    const l: Letter = { id: newId(), refNo, ...v, createdBy: u.name, createdAt: t, updatedAt: t };
    db.letters.unshift(l);
    audit(db, { actor: u.email, action: "letter.create", target: refNo, detail: v.subject || v.title });
    return { ok: true as const, id: l.id, refNo };
  });
}

export async function deleteLetter(fd: FormData) {
  const u = await requireAdmin(["founder"]);
  if (!can.manageLetters(u)) return;
  const id = s(fd.get("id"), 60);
  await tx((db) => {
    const l = db.letters.find((x) => x.id === id);
    if (!l) return;
    db.letters = db.letters.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "letter.delete", target: l.refNo, detail: l.subject });
  });
}

/** Address, phone and email printed at the foot of every letterhead. */
export async function saveLetterhead(fd: FormData) {
  const u = await requireAdmin(["founder"]);
  if (!can.manageLetters(u)) return;
  await tx((db) => {
    db.settings = {
      ...db.settings,
      letterhead: {
        address: s(fd.get("address"), 300) || undefined,
        phone: s(fd.get("phone"), 60) || undefined,
        email: s(fd.get("email"), 120) || undefined,
      },
    };
    audit(db, { actor: u.email, action: "letterhead.update" });
  });
}
