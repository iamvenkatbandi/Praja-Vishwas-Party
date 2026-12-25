import { tx, audit, now, newId, type AdminUser, type Committee, type CommitteeKind, type CommitteeStatus } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { redirect } from "../http";
import { makeAppointmentLetter } from "./letters";
import { SOCIAL_WING, areaCommitteeName, areaSeats, expandSeats, partyCommittees } from "@/lib/org-plan";

/*
 * Forming committees: the party-wide chart (Founder only) and each area unit's committee
 * (staff who may edit that unit's area).
 */

const clean = (v: FormDataEntryValue | null, max = 160) => String(v || "").trim().slice(0, max);
const kinds: CommitteeKind[] = ["general", "leadership", "independent", "department", "wing", "area"];
const statuses: CommitteeStatus[] = ["active", "planned", "suggested"];

/** May this person change this committee? */
export function mayEdit(u: AdminUser, c: Pick<Committee, "unitId" | "state" | "district">) {
  if (!c.unitId) return can.editChart(u);
  return can.editOrg(u) && inScope(u, { state: c.state || "", district: c.district });
}

const seatsFrom = (titles: string[]) => expandSeats(titles).map((title) => ({ id: newId(), title }));

/** Form the standard committee of an area unit, or one of its local wings. */
export async function formCommittee(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editOrg(u)) return;
  const unitId = clean(fd.get("unitId"), 60);
  const wingKey = clean(fd.get("wingKey"), 60);
  await tx((db) => {
    const unit = db.units.find((x) => x.id === unitId);
    if (!unit || !inScope(u, unit)) return;
    const wing = wingKey ? partyCommittees.find((t) => t.key === wingKey && t.kind === "wing") : undefined;
    if (wingKey && !wing) return;
    const key = wing ? wing.key : "area";
    if (db.committees.some((c) => c.unitId === unit.id && c.key === key)) return;
    const t = now();
    db.committees.push({
      id: newId(),
      kind: wing ? "wing" : "area",
      key,
      group: wing?.group,
      name: wing ? `${unit.name} ${wing.name}` : `${unit.name} ${areaCommitteeName[unit.type]}`,
      purpose: wing?.purpose,
      unitId: unit.id,
      state: unit.state,
      district: unit.district,
      status: "active",
      seats: seatsFrom(wing ? wing.seats : areaSeats[unit.type]),
      order: db.committees.length,
      createdAt: t,
      updatedAt: t,
    });
    audit(db, { actor: u.email, action: "committee.form", target: unit.name, detail: wing?.name || areaCommitteeName[unit.type] });
  });
}

/** Add a new party-wide committee to the chart ("if any are left, add them after"). */
export async function addCommittee(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editChart(u)) return;
  const kind = clean(fd.get("kind"), 20) as CommitteeKind;
  const name = clean(fd.get("name"), 120);
  if (!kinds.includes(kind) || kind === "area" || !name) return;
  const group = kind === "wing" ? (clean(fd.get("group"), 20) === "Functional" ? "Functional" : "Community") : undefined;
  const under = kind === "wing" && fd.get("under") === SOCIAL_WING ? SOCIAL_WING : undefined;
  const titles = clean(fd.get("seats"), 4000).split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 60);
  const id = newId();
  await tx((db) => {
    const t = now();
    db.committees.push({
      id, kind, name, group, under,
      lead: under ? "Social Media Wing President" : undefined,
      purpose: clean(fd.get("purpose"), 600) || undefined,
      status: statuses.includes(clean(fd.get("status"), 20) as CommitteeStatus) ? (clean(fd.get("status"), 20) as CommitteeStatus) : "active",
      seats: seatsFrom(titles.length ? titles : ["Head", "Member x2"]),
      order: db.committees.length,
      createdAt: t, updatedAt: t,
    });
    audit(db, { actor: u.email, action: "committee.add", target: name });
  });
  redirect(`/admin/organisation/committees/${id}`);
}

export async function updateCommittee(fd: FormData) {
  const u = await requireAdmin();
  const id = clean(fd.get("id"), 60);
  await tx((db) => {
    const c = db.committees.find((x) => x.id === id);
    if (!c || !mayEdit(u, c)) return;
    c.name = clean(fd.get("name"), 120) || c.name;
    c.purpose = clean(fd.get("purpose"), 600) || undefined;
    const st = clean(fd.get("status"), 20) as CommitteeStatus;
    if (statuses.includes(st)) c.status = st;
    c.phase = clean(fd.get("phase"), 40) || undefined;
    c.updatedAt = now();
    audit(db, { actor: u.email, action: "committee.edit", target: c.name, detail: c.status });
  });
}

export async function deleteCommittee(fd: FormData) {
  const u = await requireAdmin();
  const id = clean(fd.get("id"), 60);
  const back = await tx((db) => {
    const c = db.committees.find((x) => x.id === id);
    if (!c || !mayEdit(u, c)) return null;
    if (c.seats.some((s) => s.name)) return null; // empty the seats first
    db.committees = db.committees.filter((x) => x.id !== id);
    audit(db, { actor: u.email, action: "committee.delete", target: c.name });
    return c.unitId ? `/admin/organisation?unit=${c.unitId}` : c.under === SOCIAL_WING ? "/admin/social-media-wing?view=teams" : "/admin/organisation";
  });
  if (back) redirect(back);
}

/** Put a person in a seat: a member number or mobile links a registered member; any other text is kept as a name. Blank empties it. */
export async function assignSeat(fd: FormData) {
  const u = await requireAdmin();
  const id = clean(fd.get("committeeId"), 60);
  const seatId = clean(fd.get("seatId"), 60);
  const raw = clean(fd.get("person"), 80);
  await tx((db) => {
    const c = db.committees.find((x) => x.id === id);
    const seat = c?.seats.find((s) => s.id === seatId);
    if (!c || !seat || !mayEdit(u, c)) return;
    const before = `${seat.memberId || ""}|${seat.name || ""}`;
    const q = raw.toUpperCase().replace(/\s/g, "");
    const m = q ? db.members.find((x) => x.memberNo === q || x.mobile === q.replace(/^\+?91/, "")) : undefined;
    if (m) {
      seat.memberId = m.id;
      seat.memberNo = m.memberNo;
      seat.name = m.name;
    } else if (raw && !/^[+\d\s-]+$/.test(raw) && !/^PVP/i.test(raw)) {
      seat.memberId = seat.memberNo = undefined;
      seat.name = raw;
    } else if (!raw) {
      seat.memberId = seat.memberNo = seat.name = undefined;
    } else return; // a number that matches no member
    if (`${seat.memberId || ""}|${seat.name || ""}` !== before) seat.since = seat.name ? now() : undefined;
    c.updatedAt = now();
    audit(db, { actor: u.email, action: "committee.seat", target: c.name, detail: `${seat.title}: ${seat.name || "emptied"}` });
    // A new person in the seat gets an appointment letter, kept with the letters. An emptied seat keeps none.
    if (!seat.name) seat.letterId = undefined;
    else if (`${seat.memberId || ""}|${seat.name}` !== before) makeAppointmentLetter(db, u, c, seat);
  });
}

/** Appointment letter for someone already in a seat before letters were made automatically. */
export async function makeSeatLetter(fd: FormData) {
  const u = await requireAdmin();
  const id = clean(fd.get("committeeId"), 60);
  const seatId = clean(fd.get("seatId"), 60);
  await tx((db) => {
    const c = db.committees.find((x) => x.id === id);
    const seat = c?.seats.find((s) => s.id === seatId);
    if (!c || !seat?.name || !mayEdit(u, c)) return;
    if (seat.letterId && db.letters.some((l) => l.id === seat.letterId)) return;
    makeAppointmentLetter(db, u, c, seat);
  });
}

export async function addSeat(fd: FormData) {
  const u = await requireAdmin();
  const id = clean(fd.get("committeeId"), 60);
  const title = clean(fd.get("title"), 80);
  if (!title) return;
  await tx((db) => {
    const c = db.committees.find((x) => x.id === id);
    if (!c || !mayEdit(u, c) || c.seats.length >= 80) return;
    c.seats.push(...seatsFrom([title]));
    c.updatedAt = now();
    audit(db, { actor: u.email, action: "committee.seat.add", target: c.name, detail: title });
  });
}

export async function removeSeat(fd: FormData) {
  const u = await requireAdmin();
  const id = clean(fd.get("committeeId"), 60);
  const seatId = clean(fd.get("seatId"), 60);
  await tx((db) => {
    const c = db.committees.find((x) => x.id === id);
    const seat = c?.seats.find((s) => s.id === seatId);
    if (!c || !seat || !mayEdit(u, c) || seat.name) return;
    c.seats = c.seats.filter((s) => s.id !== seatId);
    c.updatedAt = now();
    audit(db, { actor: u.email, action: "committee.seat.remove", target: c.name, detail: seat.title });
  });
}
