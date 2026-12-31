import { tx, audit, now, newId, type AdminUser, type Committee, type CommitteeKind, type CommitteeStatus, type OrgUnit, type UnitType } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { redirect } from "../http";
import { makeAppointmentLetter } from "./letters";
import { teamSeatTitles } from "@/lib/social-map";
import { ethicsSeatTitles } from "@/lib/ethics-map";
import { researchSeatTitles } from "@/lib/research-map";
import { trainingSeatTitles } from "@/lib/training-map";
import { farmersSeatTitles } from "@/lib/farmers-map";
import { professionalsSeatTitles } from "@/lib/professionals-map";
import { studentsSeatTitles } from "@/lib/students-map";
import { tradersSeatTitles } from "@/lib/traders-map";
import { womenSeatTitles } from "@/lib/women-map";
import { workersSeatTitles } from "@/lib/workers-map";
import { youthSeatTitles } from "@/lib/youth-map";
import { itSeatTitles } from "@/lib/it-map";
import { legalSeatTitles } from "@/lib/legal-map";
import { childTypes, unitLabels } from "@/lib/org-labels";
import { ETHICS, FARMERS_WING, IT_TEAM, IT_WING, LEGAL_WING, NRI_WING, ON_HOLD, PROFESSIONALS_WING, RESEARCH, SOCIAL_WING, STUDENTS_WING, TRADERS_WING, TRAINING, WOMENS_WING, WORKERS_WING, YOUTH_WING, areaCommitteeName, citySeats, countrySeats, nriCityKey, nriCountryKey, areaSeats, expandSeats, partyCommittees, socialPage, teamOf, type CommitteeTemplate } from "@/lib/org-plan";

/*
 * Forming committees: the party-wide chart (Founder only) and each area unit's committee
 * (staff who may edit that unit's area).
 */

const clean = (v: FormDataEntryValue | null, max = 160) => String(v || "").trim().slice(0, max);
const kinds: CommitteeKind[] = ["general", "leadership", "independent", "department", "wing", "area"];
const statuses: CommitteeStatus[] = ["active", "planned", "suggested"];

/** Is this committee, or the NRI region or country above it, on hold? Nobody may be appointed there. */
export function onHold(committees: Committee[], c: Committee) {
  for (let x: Committee | undefined = c, i = 0; x && i < 4; x = x.parent ? committees.find((y) => !y.unitId && y.key === x!.parent) : undefined, i++)
    if (x.phase === ON_HOLD) return true;
  return false;
}

/** May this person change this committee? The Ethics Committee is independent, so a coordinator cannot change it even in their own area. */
export function mayEdit(u: AdminUser, c: Pick<Committee, "unitId" | "state" | "district" | "key" | "under">) {
  if (!c.unitId || c.key === ETHICS || c.under === ETHICS) return can.editChart(u);
  return can.editOrg(u) && inScope(u, { state: c.state || "", district: c.district });
}

const seatsFrom = (titles: string[]) => expandSeats(titles).map((title) => ({ id: newId(), title }));

/** A local wing of an area. An area's Social Media, Legal, IT, Farmers', Students, Youth, Professionals', Women's, Workers' or Traders Wing, or its Ethics Committee, Research Team or Training Team, gets the jobs of its level on that body's organisation map. */
function localWing(unit: OrgUnit, wing: CommitteeTemplate, order: number): Committee {
  const t = now();
  const jobs = wing.key === SOCIAL_WING ? teamSeatTitles(unit.type) : wing.key === LEGAL_WING ? legalSeatTitles(unit.type) : wing.key === IT_WING ? itSeatTitles(unit.type) : wing.key === FARMERS_WING ? farmersSeatTitles(unit.type) : wing.key === STUDENTS_WING ? studentsSeatTitles(unit.type) : wing.key === YOUTH_WING ? youthSeatTitles(unit.type) : wing.key === PROFESSIONALS_WING ? professionalsSeatTitles(unit.type) : wing.key === WOMENS_WING ? womenSeatTitles(unit.type) : wing.key === WORKERS_WING ? workersSeatTitles(unit.type) : wing.key === TRADERS_WING ? tradersSeatTitles(unit.type) : wing.key === ETHICS ? ethicsSeatTitles(unit.type) : wing.key === RESEARCH ? researchSeatTitles(unit.type) : wing.key === TRAINING ? trainingSeatTitles(unit.type) : [];
  return {
    id: newId(), kind: wing.kind, key: wing.key, group: wing.group, name: `${unit.name} ${wing.name}`, purpose: wing.purpose,
    unitId: unit.id, state: unit.state, district: unit.district, status: "active",
    seats: seatsFrom(jobs.length ? jobs : wing.seats), order, createdAt: t, updatedAt: t,
  };
}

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
    db.committees.push(wing ? localWing(unit, wing, db.committees.length) : {
      id: newId(),
      kind: "area",
      key,
      name: `${unit.name} ${areaCommitteeName[unit.type]}`,
      unitId: unit.id,
      state: unit.state,
      district: unit.district,
      status: "active",
      seats: seatsFrom(areaSeats[unit.type]),
      order: db.committees.length,
      createdAt: t,
      updatedAt: t,
    });
    audit(db, { actor: u.email, action: "committee.form", target: unit.name, detail: wing?.name || areaCommitteeName[unit.type] });
  });
}

export type AddTeamResult = { id?: string; error?: string };
const placeLevels = ["constituency", "mandal", "village"] as const;

/**
 * Add a team at one level of the Social Media, Legal, IT, Farmers', Students, Youth, Professionals', Women's, Workers' or Traders Wing's organisation map, or the Ethics Committee's, Research Team's or Training Team's. A team of the IT Team ("main") or of the wing itself
 * ("wing") gets the name and seats typed in (Founder only). An area gets one team, with the jobs of its level; a constituency, mandal or village that is not in
 * the party chart yet is added to it. A college's, ward's, circle's, work group's or market group's team is kept under the constituency it is in; a constituency has many.
 */
export async function addWingTeam(fd: FormData): Promise<AddTeamResult> {
  const u = await requireAdmin();
  const level = clean(fd.get("level"), 20);
  const wingKey = ([LEGAL_WING, IT_WING, FARMERS_WING, STUDENTS_WING, YOUTH_WING, PROFESSIONALS_WING, WOMENS_WING, WORKERS_WING, TRADERS_WING, ETHICS, RESEARCH, TRAINING] as const).find((k) => k === clean(fd.get("wing"), 40)) ?? SOCIAL_WING;
  if (level === "main" || level === "wing") {
    if (!can.editChart(u)) return { error: "Only the Founder can add this team." };
    const body = teamOf[level === "main" ? IT_TEAM : wingKey];
    const name = clean(fd.get("name"), 120);
    if (!name) return { error: "Write the team's name." };
    const titles = clean(fd.get("seats"), 4000).split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 60);
    return tx((db): AddTeamResult => {
      if (db.committees.some((c) => c.under === body.under && c.name.toLowerCase() === name.toLowerCase())) return { error: `There is already a team called ${name}.` };
      const t = now();
      const id = newId();
      db.committees.push({
        id, ...body, name,
        purpose: clean(fd.get("purpose"), 600) || undefined, status: "active",
        seats: seatsFrom(titles.length ? titles : ["Head", "Member x2"]).slice(0, 80), order: db.committees.length, createdAt: t, updatedAt: t,
      });
      audit(db, { actor: u.email, action: "committee.add", target: name });
      return { id };
    });
  }

  if (!can.editOrg(u)) return { error: "Your role cannot add teams." };
  if (wingKey === ETHICS && !can.editChart(u)) return { error: "Only the Founder can add this team." };
  const wing = partyCommittees.find((t) => t.key === wingKey)!;
  // A place inside a constituency that is not an area of the party chart: a college of the Students Wing, a ward of the Youth or Women's Wing, a town circle of the Professionals' Wing, a work group of the Workers' Wing, or a market group of the Traders Wing.
  const inside = level === "college" && wingKey === STUDENTS_WING ? { key: STUDENTS_WING as typeof STUDENTS_WING, seats: studentsSeatTitles("college") } : level === "ward" && wingKey === YOUTH_WING ? { key: YOUTH_WING as typeof YOUTH_WING, seats: youthSeatTitles("ward") } : level === "ward" && wingKey === WOMENS_WING ? { key: WOMENS_WING as typeof WOMENS_WING, seats: womenSeatTitles("ward") } : level === "circle" && wingKey === PROFESSIONALS_WING ? { key: PROFESSIONALS_WING as typeof PROFESSIONALS_WING, seats: professionalsSeatTitles("circle") } : level === "group" && wingKey === WORKERS_WING ? { key: WORKERS_WING as typeof WORKERS_WING, seats: workersSeatTitles("group") } : level === "market" && wingKey === TRADERS_WING ? { key: TRADERS_WING as typeof TRADERS_WING, seats: tradersSeatTitles("market") } : undefined;
  const depth = inside ? 0 : placeLevels.indexOf(level as (typeof placeLevels)[number]);
  const insideName = clean(fd.get(level), 120).replace(/\s+/g, " ");
  if ((depth < 0 && level !== "state" && level !== "district") || (wingKey === LEGAL_WING && level === "village") || (wingKey === ETHICS && (level === "mandal" || level === "village")) || ((wingKey === RESEARCH || wingKey === TRAINING) && level === "village")) return { error: "Choose a level." };
  const state = clean(fd.get("state"), 10);
  const district = level === "state" ? undefined : clean(fd.get("district"), 80);
  const names = placeLevels.slice(0, depth + 1).map((type) => ({ type: type as UnitType, name: clean(fd.get(type), 120).replace(/\s+/g, " ") }));
  const missing = names.find((n) => !n.name);
  if (missing) return { error: `Write the ${missing.type}'s name.` };
  if (inside && !insideName) return { error: `Write the ${level}'s name.` };
  return tx((db): AddTeamResult => {
    let unit = db.units.find((x) => x.state === state && (district ? x.type === "district" && x.district === district : x.type === "state"));
    if (!unit) return { error: `Choose a ${district === undefined ? "state" : "district"}.` };
    if (!inScope(u, unit)) return { error: "This place is outside your area." };
    const t = now();
    for (const n of names) {
      const parent: OrgUnit = unit;
      if (!childTypes[parent.type].includes(n.type)) return { error: "Choose a level." };
      let next = db.units.find((x) => x.parentId === parent.id && x.type === n.type && x.name.toLowerCase() === n.name.toLowerCase());
      if (!next) {
        next = { id: newId(), type: n.type, name: n.name, parentId: parent.id, state: parent.state, district: parent.district, createdAt: t, updatedAt: t };
        db.units.push(next);
        audit(db, { actor: u.email, action: "org.add", target: parent.name, detail: `${unitLabels[n.type]}: ${n.name}` });
      }
      unit = next;
    }
    const at = unit;
    if (inside) {
      const same = db.committees.find((c) => c.unitId === at.id && c.under === wingKey && c.name.toLowerCase() === insideName.toLowerCase());
      if (same) return { id: same.id, error: `${same.name} already has a team. It is open below.` };
      const id = newId();
      db.committees.push({
        id, ...teamOf[inside.key], lead: undefined, name: insideName, unitId: at.id, state: at.state, district: at.district, status: "active",
        seats: seatsFrom(inside.seats), order: db.committees.length, createdAt: t, updatedAt: t,
      });
      audit(db, { actor: u.email, action: "committee.form", target: insideName, detail: `${wing.name}, ${at.name}` });
      return { id };
    }
    const have = db.committees.find((c) => c.unitId === at.id && c.key === wingKey);
    if (have) return { id: have.id, error: `${at.name} already has a team. It is open below.` };
    const team = localWing(at, wing, db.committees.length);
    db.committees.push(team);
    audit(db, { actor: u.email, action: "committee.form", target: at.name, detail: wing.name });
    return { id: team.id };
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
  const titles = clean(fd.get("seats"), 4000).split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 60);
  const id = newId();
  await tx((db) => {
    const t = now();
    db.committees.push({
      id, kind, name, group,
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
    const page = c.under || c.unitId ? socialPage(c) : undefined;
    return page ? page.href : c.unitId ? `/admin/organisation?unit=${c.unitId}` : "/admin/organisation";
  });
  if (back) redirect(back);
}

/** Put a person in a seat: a member number or mobile links a registered member; any other text is kept as a name. Blank empties it. The answer says why, when nothing was saved. */
export async function assignSeat(fd: FormData): Promise<{ error?: string }> {
  const u = await requireAdmin();
  const id = clean(fd.get("committeeId"), 60);
  const seatId = clean(fd.get("seatId"), 60);
  const raw = clean(fd.get("person"), 80);
  return tx((db): { error?: string } => {
    const c = db.committees.find((x) => x.id === id);
    const seat = c?.seats.find((s) => s.id === seatId);
    if (!c || !seat) return { error: "This seat is no longer here. Reload the page." };
    if (!mayEdit(u, c)) return { error: "You cannot change this team." };
    if (raw && onHold(db.committees, c)) return { error: "This team is on hold. Nobody can be appointed now." };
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
    } else return { error: "No member has this number. Check it, or type their name." };
    if (`${seat.memberId || ""}|${seat.name || ""}` !== before) seat.since = seat.name ? now() : undefined;
    c.updatedAt = now();
    audit(db, { actor: u.email, action: "committee.seat", target: c.name, detail: `${seat.title}: ${seat.name || "emptied"}` });
    // A new person in the seat gets an appointment letter, kept with the letters. An emptied seat keeps none.
    if (!seat.name) seat.letterId = undefined;
    else if (`${seat.memberId || ""}|${seat.name}` !== before) makeAppointmentLetter(db, u, c, seat);
    return {};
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
    if (!c || !mayEdit(u, c) || c.seats.length >= 80 || onHold(db.committees, c)) return;
    c.seats.push(...seatsFrom([title]));
    c.updatedAt = now();
    audit(db, { actor: u.email, action: "committee.seat.add", target: c.name, detail: title });
  });
}

/** NRI Wing: forms a country committee under a region, or a city committee under a country. The answer says why, when nothing was saved. */
export async function formNriCommittee(fd: FormData): Promise<{ error?: string; id?: string }> {
  const u = await requireAdmin();
  const parentId = clean(fd.get("parentId"), 60);
  const place = clean(fd.get("place"), 50).replace(/\s+/g, " ");
  if (!place) return { error: "Type the name of the place." };
  return tx((db): { error?: string; id?: string } => {
    const parent = db.committees.find((x) => x.id === parentId && !x.unitId && x.under === NRI_WING);
    if (!parent || !parent.key) return { error: "This region or country is no longer here. Reload the page." };
    if (!mayEdit(u, parent)) return { error: "Only the Founder can form NRI Wing committees." };
    if (onHold(db.committees, parent)) return { error: "This region is on hold. No committees can be formed now." };
    const isRegion = parent.seats.some((s) => s.title === "Region Head");
    const isCountry = !isRegion && !!parent.parent && db.committees.some((x) => !x.unitId && x.key === parent.parent && x.seats.some((s) => s.title === "Region Head"));
    if (!isRegion && !isCountry) return { error: "A committee can be formed only under a region or a country." };
    const key = isRegion ? nriCountryKey(place) : nriCityKey(place);
    if (db.committees.some((x) => !x.unitId && x.key === key)) return { error: `${place} already has a committee.` };
    const t = now();
    const id = newId();
    db.committees.push({
      id, kind: "wing", key, group: "Community", under: NRI_WING, parent: parent.key, status: "active", lead: isRegion ? "Region Head" : "Country Convener",
      name: isRegion ? `${place} Committee` : `${place} City Committee`,
      purpose: isRegion ? `Leads the party's members and cities in ${place}.` : `The party's members living in ${place}.`,
      seats: seatsFrom(isRegion ? countrySeats : citySeats),
      order: Math.max(0, ...db.committees.map((x) => x.order)) + 1, createdAt: t, updatedAt: t,
    });
    audit(db, { actor: u.email, action: "committee.add", target: isRegion ? `${place} Committee` : `${place} City Committee`, detail: parent.name });
    return { id };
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
