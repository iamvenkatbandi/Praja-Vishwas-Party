import { skillsText } from "@/content/skills";
import { requireAdmin, can, inScope, mask } from "../auth";
import { read, tx, audit, type AdminUser, type DB, type Member, type SkillsProfile } from "../db";
import { asSubmission, currentProfiles } from "../skills";
import { notFound, redirect } from "../http";

/* Data for the Skills directory in the control room. Each person sees only the forms of their own area. */

const { en, te } = skillsText;
/** People on one page of the list, and forms in one PDF. */
const PAGE = 50;
const lists = { skills: "skillList", interests: "interestList", abilities: "abilityList", areas: "areaList" } as const;

/** Everything a search looks through: the person's own words, and the ticked choices in both languages. */
function searchText(p: SkillsProfile, m?: Member) {
  const ticked = (Object.keys(lists) as (keyof typeof lists)[]).flatMap((k) =>
    p[k].flatMap((key) => [(en[lists[k]] as Record<string, string>)[key], (te[lists[k]] as Record<string, string>)[key]]),
  );
  return [p.name, p.refNo, p.mobile, p.typedMemberNo, m?.memberNo, p.district, p.constituency, p.mandal, p.village, p.position, p.occupation, p.otherSkills, p.details, ...ticked]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
}

/** The people in the viewer's area (all), and those who match the search and filters (list). */
function search(db: DB, u: AdminUser, q: URLSearchParams) {
  const get = (k: string) => q.get(k) || "";
  const words = get("q").trim().toLowerCase().split(/\s+/).filter(Boolean);
  const members = new Map(db.members.map((m) => [m.id, m]));
  const all = currentProfiles(db).filter((p) => inScope(u, p));
  const list = all.filter((p) => {
    if (get("skill") && !p.skills.includes(get("skill"))) return false;
    if (get("interest") && !p.interests.includes(get("interest"))) return false;
    if (get("ability") && !p.abilities.includes(get("ability"))) return false;
    if (get("group") && p.group !== get("group")) return false;
    if (get("years") && p.years !== get("years")) return false;
    if (get("district") && p.district !== get("district")) return false;
    if (!words.length) return true;
    const hay = searchText(p, p.memberId ? members.get(p.memberId) : undefined);
    return words.every((w) => hay.includes(w));
  });
  return { members, all, list };
}

export const skillsViews = {
  "admin.skills": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeSkills(u)) redirect("/admin");
    const page = Math.max(1, Number(q.get("page")) || 1);
    return read((db) => {
      const { members, all, list } = search(db, u, q);
      return {
        total: all.length,
        found: list.length,
        pageSize: PAGE,
        districts: [...new Set(all.map((p) => p.district).filter(Boolean))].sort(),
        /** How many people have each skill. */
        counts: Object.fromEntries(Object.keys(en.skillList).map((k) => [k, all.filter((p) => p.skills.includes(k)).length])),
        rows: list.slice((page - 1) * PAGE, page * PAGE).map((p) => ({
          id: p.id, refNo: p.refNo, name: p.name, group: p.group, mobile: mask(p.mobile, u), state: p.state, district: p.district, mandal: p.mandal,
          position: p.position, occupation: p.occupation, skills: p.skills, otherSkills: p.otherSkills, years: p.years, hours: p.hours, status: p.status,
          memberNo: p.memberId ? members.get(p.memberId)?.memberNo : undefined,
        })),
      };
    });
  },

  /** The filled forms themselves, for PDFs: one person (id), or one page of a search. Every download is logged. */
  "admin.skillsPdf": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeSkills(u)) redirect("/admin");
    const id = q.get("id");
    const page = Math.max(1, Number(q.get("page")) || 1);
    return tx((db) => {
      const found = id ? db.skillsProfiles.filter((p) => p.id === id && inScope(u, p)) : search(db, u, q).list.slice((page - 1) * PAGE, page * PAGE);
      if (found.length) audit(db, { actor: u.email, action: "skills.pdf", target: found.length === 1 ? found[0].refNo : `${found.length} forms` });
      return { submissions: found.map((p) => asSubmission(p, mask(p.mobile, u))), letterhead: db.settings?.letterhead || {} };
    });
  },

  "admin.skillsProfile": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeSkills(u)) redirect("/admin");
    const id = q.get("id");
    const p = await read((db) => db.skillsProfiles.find((x) => x.id === id));
    if (!p || !inScope(u, p)) notFound();
    await tx((db) => audit(db, { actor: u.email, action: "skills.view", target: p.refNo }));
    return read((db) => {
      const linked = p.memberId ? db.members.find((m) => m.id === p.memberId) : undefined;
      const same = linked ?? db.members.find((m) => m.mobile === p.mobile);
      return {
        profile: { id: p.id, refNo: p.refNo, name: p.name, mobile: mask(p.mobile, u), status: p.status, notes: p.notes, createdAt: p.createdAt, typedMemberNo: p.typedMemberNo },
        submission: asSubmission(p, mask(p.mobile, u)),
        linked: !!linked,
        /** The linked member, or else the member with the same mobile number, if in the viewer's area. */
        member: same && inScope(u, same) ? { id: same.id, name: same.name, memberNo: same.memberNo, district: same.district, status: same.status } : null,
        memberElsewhere: !!same && !inScope(u, same),
        /** Other forms from the same member or the same number, newest first. */
        others: db.skillsProfiles
          .filter((x) => x.id !== p.id && inScope(u, x) && (x.mobile === p.mobile || (!!p.memberId && x.memberId === p.memberId)))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((x) => ({ id: x.id, refNo: x.refNo, name: x.name, createdAt: x.createdAt })),
        canDelete: can.deleteSkills(u),
      };
    });
  },
};
