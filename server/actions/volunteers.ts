import { tx, audit, now, type AdminUser, type AppSubmission, type DB, type VolunteerApplication } from "../db";
import { requireAdmin, can, inScope } from "../auth";
import { submissionStatuses } from "./appforms";

/* The team's work on volunteer applications. Each person can only change those of their own area. */

async function change(fd: FormData, fn: (db: DB, app: VolunteerApplication, u: AdminUser) => void) {
  const u = await requireAdmin();
  if (!can.manageVolunteers(u)) return;
  const id = String(fd.get("id") || "").slice(0, 60);
  await tx((db) => {
    const app = db.volunteerApps.find((x) => x.id === id);
    if (!app || !inScope(u, app)) return;
    fn(db, app, u);
    app.updatedAt = now();
  });
}

export async function setVolunteerAppStatus(fd: FormData) {
  const status = String(fd.get("status")) as AppSubmission["status"];
  if (!submissionStatuses.includes(status)) return;
  await change(fd, (db, app, u) => {
    app.status = status;
    audit(db, { actor: u.email, action: `volunteerapp.${status}`, target: app.refNo });
  });
}

export async function addVolunteerAppNote(fd: FormData) {
  const text = String(fd.get("note") || "").trim().slice(0, 2000);
  if (!text) return;
  await change(fd, (db, app, u) => {
    app.notes.unshift({ at: now(), by: u.name, text });
    audit(db, { actor: u.email, action: "volunteerapp.note", target: app.refNo });
  });
}

/** Makes an existing member a volunteer from their application, once the team has confirmed it is really them. */
export async function acceptVolunteer(fd: FormData) {
  await change(fd, (db, app, u) => {
    const m = db.members.find((x) => x.id === app.memberId);
    if (!m || !inScope(u, m) || m.kind.includes("volunteer")) return;
    m.kind.push("volunteer");
    m.skills = Array.from(new Set([...(m.skills || []), ...(app.skills || [])]));
    m.hours = app.hours || m.hours;
    m.updatedAt = now();
    app.status = "selected";
    audit(db, { actor: u.email, action: "volunteer.accept", target: m.memberNo, detail: app.refNo });
  });
}
