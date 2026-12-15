"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { tx, audit, now, newId, type PartyEvent, type VolunteerTask } from "@/lib/db";
import { requireAdmin, can, inScope } from "@/lib/auth";
import { isValidDistrict, type StateCode } from "@/lib/places";

const s = (v: FormDataEntryValue | null, max = 200) => String(v || "").trim().slice(0, max);

function readEvent(fd: FormData) {
  const state = s(fd.get("state"), 10);
  const district = s(fd.get("district"), 80);
  const date = s(fd.get("date"), 10);
  const time = s(fd.get("time"), 5) || "10:00";
  return {
    title: { en: s(fd.get("titleEn"), 160), te: s(fd.get("titleTe"), 160) },
    body: { en: s(fd.get("bodyEn"), 4000), te: s(fd.get("bodyTe"), 4000) },
    startsAt: /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T${time}:00+05:30`).toISOString() : "",
    venue: s(fd.get("venue"), 200),
    state,
    district: district && isValidDistrict(state as StateCode, district) ? district : undefined,
    volunteersNeeded: Math.max(0, Math.min(5000, Number(fd.get("volunteersNeeded")) || 0)),
    status: (["draft", "published", "cancelled"].includes(s(fd.get("status"))) ? s(fd.get("status")) : "draft") as PartyEvent["status"],
  };
}

export async function saveEvent(fd: FormData) {
  const u = await requireAdmin();
  if (!can.manageEvents(u)) return;
  const id = s(fd.get("id"), 60);
  const v = readEvent(fd);
  if (!v.title.en && !v.title.te) return;
  if (!v.startsAt || !["AP", "TG"].includes(v.state)) return;
  if (!v.title.en) v.title.en = v.title.te;
  if (!v.title.te) v.title.te = v.title.en;
  if (!v.body.en) v.body.en = v.body.te;
  if (!v.body.te) v.body.te = v.body.en;
  if (!inScope(u, { state: v.state, district: v.district })) return;
  const savedId = await tx((db) => {
    const t = now();
    if (id) {
      const e = db.events.find((x) => x.id === id);
      if (!e || !inScope(u, e)) return null;
      Object.assign(e, v, { updatedAt: t });
      audit(db, { actor: u.email, action: "event.update", target: e.title.en });
      return e.id;
    }
    const e: PartyEvent = { id: newId(), ...v, createdBy: u.name, createdAt: t, updatedAt: t };
    db.events.push(e);
    audit(db, { actor: u.email, action: "event.create", target: e.title.en });
    return e.id;
  });
  revalidatePath("/admin/events");
  revalidatePath("/[lang]/events", "page");
  if (savedId) redirect(`/admin/events/${savedId}`);
}

export async function assignTask(fd: FormData) {
  const u = await requireAdmin();
  if (!can.manageVolunteers(u)) return;
  const memberId = s(fd.get("memberId"), 60);
  const eventId = s(fd.get("eventId"), 60) || undefined;
  const title = s(fd.get("title"), 200);
  const due = s(fd.get("due"), 10) || undefined;
  if (!memberId || !title) return;
  await tx((db) => {
    const m = db.members.find((x) => x.id === memberId);
    if (!m || !inScope(u, m)) return;
    const t = now();
    const task: VolunteerTask = {
      id: newId(), title, eventId, memberId: m.id, memberName: m.name, memberMobile: m.mobile,
      state: m.state, district: m.district, due, status: "assigned", createdBy: u.name, createdAt: t, updatedAt: t,
    };
    db.tasks.push(task);
    audit(db, { actor: u.email, action: "task.assign", target: m.memberNo, detail: title });
  });
  revalidatePath("/admin/volunteers");
  if (eventId) revalidatePath(`/admin/events/${eventId}`);
}

export async function setTaskStatus(fd: FormData) {
  const u = await requireAdmin();
  if (!can.manageVolunteers(u)) return;
  const id = s(fd.get("id"), 60);
  const status = s(fd.get("status"), 20) as VolunteerTask["status"];
  if (!["assigned", "accepted", "done", "dropped"].includes(status)) return;
  let eventId: string | undefined;
  await tx((db) => {
    const task = db.tasks.find((x) => x.id === id);
    if (!task || !inScope(u, task)) return;
    task.status = status;
    task.updatedAt = now();
    eventId = task.eventId;
    audit(db, { actor: u.email, action: `task.${status}`, target: task.memberName, detail: task.title });
  });
  revalidatePath("/admin/volunteers");
  if (eventId) revalidatePath(`/admin/events/${eventId}`);
}
