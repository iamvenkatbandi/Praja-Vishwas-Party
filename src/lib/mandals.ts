/** The mandals and villages of each district, from the map files in public/slides/maps. */

interface Place { en?: string; te?: string; at?: [number, number]; d: string }
/** A small village or hamlet inside the border of another village. */
export interface Spot { en: string; te: string; at: [number, number] }
export interface Mandal extends Place { en: string; te: string; villages: Place[]; places?: Spot[] }

/** The mandals of a district with their villages. A file for each district, read when it is chosen. */
export async function loadMandals(district: string): Promise<Mandal[]> {
  const file = district.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
  const r = await fetch(`/slides/maps/${file}.json`);
  if (!r.ok) throw new Error("map");
  return r.json();
}
