import { tx, audit, now, newId, type Letter, type LetterTable } from "../db";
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

export type SaveLetterResult = { ok: true; id: string; refNo: string } | { ok: false; error: string };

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
  };
  if (kind === "letter" && !v.body) return { ok: false, error: "Write the letter before saving." };
  if (kind === "appointment" && !table?.rows.some((r) => r.some((c) => c.trim()))) return { ok: false, error: "Add at least one person to the table before saving." };
  return tx((db) => {
    const t = now();
    if (id) {
      const l = db.letters.find((x) => x.id === id);
      if (!l) return { ok: false as const, error: "That letter no longer exists." };
      Object.assign(l, v, { updatedBy: u.name, updatedAt: t });
      audit(db, { actor: u.email, action: "letter.update", target: l.refNo, detail: v.subject || v.title });
      return { ok: true as const, id: l.id, refNo: l.refNo };
    }
    db.counters.letter = (db.counters.letter || 0) + 1;
    const refNo = `PVP/${v.date.slice(0, 4)}/${String(db.counters.letter).padStart(4, "0")}`;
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

/** Address, phone, email and website printed at the foot of every letterhead. */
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
        website: s(fd.get("website"), 120) || undefined,
      },
    };
    audit(db, { actor: u.email, action: "letterhead.update" });
  });
}
