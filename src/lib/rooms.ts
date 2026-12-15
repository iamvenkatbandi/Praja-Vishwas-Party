import "server-only";
import type { AdminUser } from "./db";
import { states } from "./places";

export type Room = { id: string; name: string; group: "Team" | "States" | "Districts"; hint: string };

const stateName = (c: string) => (c === "AP" || c === "TG" ? states[c].en : c);

/** Rooms follow the committee tree: whole team, leadership, each state, each district. */
export function roomsFor(u: AdminUser, team: AdminUser[]): Room[] {
  const rooms: Room[] = [{ id: "all", name: "Whole team", group: "Team", hint: "Everyone in the control room" }];
  if (u.role === "founder" || u.role === "state_coordinator") rooms.push({ id: "core", name: "Leadership", group: "Team", hint: "Founder and state coordinators" });
  if (u.role === "recruitment_panel" || u.role === "founder") rooms.push({ id: "hiring", name: "Hiring panel", group: "Team", hint: "Founder and recruitment panel" });
  const stateCodes = u.scopeState ? [u.scopeState] : ["AP", "TG"];
  for (const s of stateCodes) rooms.push({ id: `state:${s}`, name: stateName(s), group: "States", hint: `Everyone working in ${stateName(s)}` });
  const districts = new Set<string>();
  if (u.scopeDistrict && u.scopeState) districts.add(`${u.scopeState}:${u.scopeDistrict}`);
  else for (const a of team) if (a.active && a.scopeDistrict && a.scopeState && (!u.scopeState || a.scopeState === u.scopeState)) districts.add(`${a.scopeState}:${a.scopeDistrict}`);
  for (const d of [...districts].sort()) {
    const [s, name] = d.split(":");
    rooms.push({ id: `district:${d}`, name, group: "Districts", hint: `${name} district team, ${stateName(s)}` });
  }
  return rooms;
}

export function canJoin(u: AdminUser, room: string, team: AdminUser[]) {
  return roomsFor(u, team).some((r) => r.id === room);
}
