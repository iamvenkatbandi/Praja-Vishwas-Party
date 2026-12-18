import type { UnitType } from "./types";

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
