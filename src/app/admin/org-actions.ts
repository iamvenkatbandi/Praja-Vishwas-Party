"use server";

import { revalidatePath } from "next/cache";
import { tx, audit, now, newId, unitTypes, type UnitType } from "@/lib/db";
import { requireAdmin, can, inScope } from "@/lib/auth";
import { childTypes } from "@/lib/org";

const clean = (v: FormDataEntryValue | null, max = 160) => String(v || "").trim().slice(0, max);

export async function addUnits(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editOrg(u)) return;
  const parentId = clean(fd.get("parentId"), 60);
  const type = clean(fd.get("type"), 20) as UnitType;
  const lines = clean(fd.get("names"), 20000).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 500);
  if (!unitTypes.includes(type) || !lines.length) return;
  await tx((db) => {
    const parent = db.units.find((x) => x.id === parentId);
    if (!parent || !inScope(u, parent) || !childTypes[parent.type].includes(type)) return;
    const t = now();
    for (const line of lines) {
      // "123, Govt School Room 2" -> code 123, name "Govt School Room 2"
      const m = line.match(/^(\d{1,4})\s*[,.\-:]\s*(.+)$/);
      const code = m ? m[1] : undefined;
      const name = (m ? m[2] : line).slice(0, 120);
      if (db.units.some((x) => x.parentId === parent.id && x.name.toLowerCase() === name.toLowerCase() && x.code === code)) continue;
      db.units.push({ id: newId(), type, name, code, parentId: parent.id, state: parent.state, district: parent.district, createdAt: t, updatedAt: t });
    }
    audit(db, { actor: u.email, action: "org.add", target: parent.name, detail: `${lines.length} ${type}` });
  });
  revalidatePath("/admin/organisation");
}

export async function setIncharge(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editOrg(u)) return;
  const unitId = clean(fd.get("unitId"), 60);
  const q = clean(fd.get("member"), 40).toUpperCase().replace(/\s/g, "");
  await tx((db) => {
    const unit = db.units.find((x) => x.id === unitId);
    if (!unit || !inScope(u, unit)) return;
    if (!q) {
      unit.inchargeMemberId = unit.inchargeName = unit.inchargeMobile = undefined;
    } else {
      const m = db.members.find((x) => x.memberNo === q || x.mobile === q.replace(/^\+?91/, ""));
      if (!m) return;
      unit.inchargeMemberId = m.id;
      unit.inchargeName = m.name;
      unit.inchargeMobile = m.mobile;
      m.unitId = unit.id;
    }
    unit.updatedAt = now();
    audit(db, { actor: u.email, action: "org.incharge", target: unit.name, detail: q || "cleared" });
  });
  revalidatePath("/admin/organisation");
}

export async function renameUnit(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editOrg(u)) return;
  const id = clean(fd.get("id"), 60);
  await tx((db) => {
    const unit = db.units.find((x) => x.id === id);
    if (!unit || !inScope(u, unit) || unit.type === "state" || unit.type === "district") return;
    unit.name = clean(fd.get("name"), 120) || unit.name;
    unit.code = clean(fd.get("code"), 10) || undefined;
    unit.notes = clean(fd.get("notes"), 1000) || undefined;
    unit.updatedAt = now();
    audit(db, { actor: u.email, action: "org.edit", target: unit.name });
  });
  revalidatePath("/admin/organisation");
}

export async function deleteUnit(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editOrg(u)) return;
  const id = clean(fd.get("id"), 60);
  await tx((db) => {
    const unit = db.units.find((x) => x.id === id);
    if (!unit || !inScope(u, unit) || unit.type === "state" || unit.type === "district") return;
    if (db.units.some((x) => x.parentId === id)) return; // only empty units can be removed
    db.units = db.units.filter((x) => x.id !== id);
    for (const m of db.members) if (m.unitId === id) m.unitId = undefined;
    audit(db, { actor: u.email, action: "org.delete", target: unit.name });
  });
  revalidatePath("/admin/organisation");
}

export async function assignMemberUnit(fd: FormData) {
  const u = await requireAdmin();
  if (!can.editOrg(u)) return;
  const memberId = clean(fd.get("memberId"), 60);
  const unitId = clean(fd.get("unitId"), 60);
  await tx((db) => {
    const m = db.members.find((x) => x.id === memberId);
    if (!m || !inScope(u, m)) return;
    const unit = unitId ? db.units.find((x) => x.id === unitId) : undefined;
    if (unitId && (!unit || !inScope(u, unit))) return;
    m.unitId = unit?.id;
    m.updatedAt = now();
    audit(db, { actor: u.email, action: "member.unit", target: m.memberNo, detail: unit?.name || "cleared" });
  });
  revalidatePath(`/admin/members/${memberId}`);
}
