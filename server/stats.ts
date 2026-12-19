import { read } from "./db";

export async function publicStats() {
  // Never let a database hiccup take the public home page down.
  return read((db) => {
    const districts = new Set(db.members.map((m) => `${m.state}:${m.district}`));
    return {
      members: db.members.length,
      founders: db.members.filter((m) => m.kind.includes("founder") && m.founderStage === "accepted").length,
      districts: districts.size,
      volunteers: db.members.filter((m) => m.kind.includes("volunteer")).length,
    };
  }).catch((e) => {
    console.error("publicStats failed", e);
    return { members: 0, founders: 0, districts: 0, volunteers: 0 };
  });
}
