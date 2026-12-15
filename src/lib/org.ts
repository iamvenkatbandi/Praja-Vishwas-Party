import "server-only";
import { newId, now, type OrgUnit, type UnitType } from "./db";
import { states } from "./places";

export const unitLabels: Record<UnitType, string> = {
  state: "State",
  district: "District",
  constituency: "Assembly constituency",
  mandal: "Mandal / ward",
  village: "Village / area",
  booth: "Polling booth",
};

/** Which unit types can sit under which. */
export const childTypes: Record<UnitType, UnitType[]> = {
  state: ["district"],
  district: ["constituency"],
  constituency: ["mandal"],
  mandal: ["village", "booth"],
  village: ["booth"],
  booth: [],
};

/** Create state and district units the first time (idempotent). Mutates units. */
export function seedBaseUnits(units: OrgUnit[]) {
  const t = now();
  for (const code of ["AP", "TG"] as const) {
    let st = units.find((u) => u.type === "state" && u.state === code);
    if (!st) {
      st = { id: newId(), type: "state", name: states[code].en, parentId: null, state: code, createdAt: t, updatedAt: t };
      units.push(st);
    }
    for (const d of states[code].districts) {
      if (!units.some((u) => u.type === "district" && u.state === code && u.district === d))
        units.push({ id: newId(), type: "district", name: d, parentId: st.id, state: code, district: d, createdAt: t, updatedAt: t });
    }
  }
}

export function pathOf(units: OrgUnit[], id: string | undefined): OrgUnit[] {
  const out: OrgUnit[] = [];
  let cur = units.find((u) => u.id === id);
  while (cur) {
    out.unshift(cur);
    cur = cur.parentId ? units.find((u) => u.id === cur!.parentId) : undefined;
  }
  return out;
}

/** All unit ids at or below a unit. */
export function subtreeIds(units: OrgUnit[], id: string): Set<string> {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const u of units) if (u.parentId && ids.has(u.parentId) && !ids.has(u.id)) { ids.add(u.id); grew = true; }
  }
  return ids;
}
