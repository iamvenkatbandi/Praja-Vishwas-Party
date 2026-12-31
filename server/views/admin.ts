import { joinOrder } from "@/lib/join-boxes";
import { mergePosts, joinOptional } from "../content";
import { requireAdmin, currentAdmin, can, inScope, mask, roleLabels } from "../auth";
import { read, tx, audit, newId, now, type AdminUser, type Member, type VolunteerTask, type OrgUnit, type Committee, type UnitType } from "../db";
import { ETHICS, ETHICS_ZONES, FARMERS_WING, FARMERS_ZONES, IT_TEAM, IT_WING, IT_ZONES, LEGAL_WING, LEGAL_ZONES, NRI_GULF, NRI_WING, ON_HOLD, nriCityKey, PROFESSIONALS_WING, PROFESSIONALS_ZONES, RESEARCH, RESEARCH_ZONES, SOCIAL_WING, STUDENTS_WING, STUDENTS_ZONES, TRADERS_WING, TRADERS_ZONES, TRAINING, TRAINING_ZONES, WOMENS_WING, WOMENS_ZONES, WORKERS_WING, WORKERS_ZONES, YOUTH_WING, YOUTH_ZONES, areaCommitteeName, expandSeats, localWingKeys, mediaSeatsFor, partyCommittees, statusLabels, teamOf, teamSeatsFor } from "@/lib/org-plan";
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
import { legalSeatTitles, legalZones, zoneSeat } from "@/lib/legal-map";
import { states as places } from "@/lib/places";
import { mayEdit } from "../actions/committees";
import { letterHeads } from "../actions/letters";
import { personHead, unitHead } from "@/lib/org-te";
import { unreadTotal, staffOf, team } from "../chat";
import { pathOf, seedBaseUnits, subtreeIds, unitLabels, childTypes } from "../org";
import { fillVolunteerApps, withoutApp } from "../volunteers";
import { currentProfiles, profileOfMember } from "../skills";
import { byCode, broughtInBy } from "../referrals";
import { waitingFor } from "../activity";
import { legalWaiting } from "../legal";
import { farmersWaiting } from "../farmers";
import { studentsWaiting } from "../students";
import { youthWaiting } from "../youth";
import { professionalsWaiting } from "../professionals";
import { womenWaiting } from "../women";
import { tradersWaiting } from "../traders";
import { workersWaiting } from "../workers";
import { wingsOn } from "../wing-work";
import { placeKey, tidyName } from "@/lib/social";
import { listPlaces, passedWaiting, socialOn, socialWaiting } from "../social";
import { reviewer } from "../verification";
import { hasPhoto, photosOn } from "../photos";
import { needsTelling } from "@/lib/verification";
import { notFound, redirect } from "../http";
import type { Me } from "@/lib/roles";

/*
 * Data for each control-room page. Each view checks the role, keeps to the person's
 * own area, masks contact details where the role says so, and returns only what the page shows.
 */

const me = (u: AdminUser): Me => ({ id: u.id, name: u.name, email: u.email, role: u.role, scopeState: u.scopeState, scopeDistrict: u.scopeDistrict, scopeZone: u.scopeZone, scopeConstituency: u.scopeConstituency });
const str = (q: URLSearchParams, k: string) => q.get(k) || "";

/** Volunteer tasks, without the phone number for roles that may not see it. */
const taskOut = (u: AdminUser) => (t: VolunteerTask) => ({ ...t, memberMobile: can.fullContact(u) ? t.memberMobile : "" });

function memberRow(u: AdminUser, m: Member) {
  return { id: m.id, memberNo: m.memberNo, name: m.name, mobile: mask(m.mobile, u), state: m.state, district: m.district, kind: m.kind, status: m.status, createdAt: m.createdAt };
}

/** Who invited a member. A referrer outside the viewer's area shows by member number only. */
function referrerOut(u: AdminUser, codes: Map<string, Member>, m: Member) {
  const by = m.referredBy ? codes.get(m.referredBy) : undefined;
  if (!by) return null;
  return inScope(u, by) ? { id: by.id, name: by.name, memberNo: by.memberNo } : { memberNo: by.memberNo };
}

/** What a membership card shows. */
export function cardOf(m: Member) {
  return { id: m.id, name: m.name, memberNo: m.memberNo, district: m.district, state: m.state, joined: m.createdAt, kind: m.kind, status: m.status, photoId: m.photo?.id };
}

/** Before showing volunteer applications: gives volunteers from before applications were kept theirs. */
async function readyVolunteerApps() {
  if (await read((db) => withoutApp(db).length > 0)) await tx(fillVolunteerApps);
}

const FOUNDER_SEAT = "pac-founder-seat";
const MEDIA_SEATS = "media-seats-2026-12-24";
const TEAM_SEATS = "team-seats-2026-12-24";
/** Where a team on a wing's map is: the IT Team, the wing itself, a wing's zones, an area, or a college, ward, town circle, work group or market group in it. */
type TeamLevel = UnitType | "college" | "ward" | "circle" | "group" | "market" | "main" | "wing" | "zone";
const MAIN_ACCOUNTS = "main-accounts-2026-12-25";
const SPLIT_NRI = "split-professionals-nri-2026-12-25";
const NRI_ABROAD = "nri-abroad-2026-12-25";
const NRI_COMMITTEES = "nri-committees-2026-12-25";
const GULF_OPEN = "gulf-open-2026-12-25";
const LEGAL_MAP = "legal-map-2026-12-26";
const LEGAL_ZONE_NAMES = "legal-zone-names-2026-12-26";
const IT_MAP = "it-map-2026-12-26";
const FARMERS_MAP = "farmers-map-2026-12-26";
const STUDENTS_MAP = "students-map-2026-12-26";
const YOUTH_MAP = "youth-map-2026-12-26";
const PROFESSIONALS_MAP = "professionals-map-2026-12-27";
const WOMENS_MAP = "womens-map-2026-12-27";
const WORKERS_MAP = "workers-map-2026-12-27";
const TRADERS_MAP = "traders-map-2026-12-27";
const ETHICS_MAP = "ethics-map-2026-12-31";
const ETHICS_BODIES = "ethics-bodies-2026-12-31";
const RESEARCH_MAP = "research-map-2026-12-31";
const TRAINING_MAP = "training-map-2026-12-31";

/** Plan committees not yet added to the chart. A key once added is never added again, so a removed committee stays removed. */
function chartToAdd(committees: Committee[], chartKeys?: string[]) {
  const have = new Set(committees.filter((c) => !c.unitId && c.key).map((c) => c.key));
  // Before chartKeys existed, the whole first plan was added at once.
  const done = new Set(chartKeys ?? (have.size ? partyCommittees.filter((p) => !p.added).map((p) => p.key) : []));
  return partyCommittees.filter((p) => !have.has(p.key) && !done.has(p.key));
}

/** What a chart card shows about one committee. */
function committeeCard(c: Committee) {
  return {
    id: c.id, kind: c.kind, key: c.key, name: c.name, group: c.group, under: c.under, status: c.status, phase: c.phase, lead: c.lead,
    purpose: c.purpose, unitId: c.unitId, seats: c.seats.length, filled: c.seats.filter((x) => x.name).length,
    head: c.seats[0]?.name ? { title: c.seats[0].title, name: c.seats[0].name } : null,
  };
}

/** The committees and areas, after adding anything the plan has and the live chart does not have yet. */
async function readyChart(u: AdminUser) {
  let all = await read((db) => ({ committees: db.committees, units: db.units, toAdd: chartToAdd(db.committees, db.settings.chartKeys), fixes: [FOUNDER_SEAT, MEDIA_SEATS, TEAM_SEATS, MAIN_ACCOUNTS, SPLIT_NRI, NRI_ABROAD, NRI_COMMITTEES, GULF_OPEN, LEGAL_MAP, LEGAL_ZONE_NAMES, IT_MAP, FARMERS_MAP, STUDENTS_MAP, YOUTH_MAP, PROFESSIONALS_MAP, WOMENS_MAP, WORKERS_MAP, TRADERS_MAP, ETHICS_MAP, ETHICS_BODIES, RESEARCH_MAP, TRAINING_MAP].some((f) => !(db.settings.chartFixes || []).includes(f)) }));
  if (all.toAdd.length || all.fixes || !all.units.some((x) => x.type === "district")) {
    all = await tx((db) => {
      if (!db.units.some((x) => x.type === "district")) seedBaseUnits(db.units);
      const toAdd = chartToAdd(db.committees, db.settings.chartKeys);
      if (toAdd.length) {
        const t = now();
        const at = partyCommittees.map((p) => p.key);
        for (const p of toAdd)
          db.committees.push({
            id: newId(), kind: p.kind, key: p.key, name: p.name, purpose: p.purpose, group: p.group, under: p.under, status: p.status,
            phase: p.phase, lead: p.lead, parent: p.parent, seats: expandSeats(p.seats).map((title) => ({ id: newId(), title })),
            order: at.indexOf(p.key), createdAt: t, updatedAt: t,
          });
        audit(db, { actor: u.email, action: "committee.seed", target: "Party chart", detail: `${toAdd.length} committees` });
      }
      // Founder decision, 18 Dec 2026: the Founder keeps a permanent seat on the Political Affairs Committee.
      if (!(db.settings.chartFixes || []).includes(FOUNDER_SEAT)) {
        const pac = db.committees.find((c) => !c.unitId && c.key === "political-affairs");
        if (pac && !pac.seats.some((x) => x.title.startsWith("Founder"))) {
          pac.seats.unshift({ id: newId(), title: "Founder (permanent seat)" });
          if (pac.purpose === "Seven senior leaders who decide strategy, alliances and big political calls.")
            pac.purpose = partyCommittees.find((p) => p.key === "political-affairs")?.purpose;
          pac.updatedAt = now();
        }
        db.settings.chartFixes = [...(db.settings.chartFixes || []), FOUNDER_SEAT];
      }
      // Founder's ask, 24 Dec 2026: spokespersons and on-screen presenters in the relevant wings, departments
      // and state and district committees. Adds only the seats a committee is missing, party-wide and local.
      // Adds only the seats a committee is missing, party-wide and local.
      const addMissing = (seatsFor: typeof mediaSeatsFor) => {
        let added = 0;
        for (const c of db.committees) {
          const unitType = c.unitId ? db.units.find((x) => x.id === c.unitId)?.type : undefined;
          const want = seatsFor(c.key, unitType);
          const have = new Map<string, number>();
          for (const s of c.seats) have.set(s.title, (have.get(s.title) || 0) + 1);
          for (const title of want) {
            if ((have.get(title) || 0) > 0) have.set(title, have.get(title)! - 1);
            else { c.seats.push({ id: newId(), title }); added++; c.updatedAt = now(); }
          }
        }
        return added;
      };
      if (!(db.settings.chartFixes || []).includes(MEDIA_SEATS)) {
        const added = addMissing(mediaSeatsFor);
        db.settings.chartFixes = [...(db.settings.chartFixes || []), MEDIA_SEATS];
        if (added) audit(db, { actor: u.email, action: "committee.seed", target: "Party chart", detail: `${added} spokesperson and presenter seats` });
      }
      // Founder's ask, 24 Dec 2026: presenter coordination in the Media Wing; leader outreach and programmes
      // in-charges on state and district committees.
      if (!(db.settings.chartFixes || []).includes(TEAM_SEATS)) {
        const added = addMissing(teamSeatsFor);
        db.settings.chartFixes = [...(db.settings.chartFixes || []), TEAM_SEATS];
        if (added) audit(db, { actor: u.email, action: "committee.seed", target: "Party chart", detail: `${added} outreach, programmes and presenter seats` });
      }
      // Founder's ask, 25 Dec 2026: the main party's accounts belong to the IT Team, not the Social Media Wing.
      // Their teams move with everybody in them; the wing keeps the team that guides its own volunteers.
      if (!(db.settings.chartFixes || []).includes(MAIN_ACCOUNTS)) {
        const moved = db.committees.filter((c) => !c.unitId && c.under === SOCIAL_WING && c.key !== "social-network");
        for (const c of moved) Object.assign(c, teamOf[IT_TEAM], { updatedAt: now() });
        db.settings.chartFixes = [...(db.settings.chartFixes || []), MAIN_ACCOUNTS];
        if (moved.length) audit(db, { actor: u.email, action: "committee.move", target: "Social Media and Technology (IT) Team", detail: `${moved.length} teams from the Social Media Wing` });
      }
      // Founder's ask, 25 Dec 2026: the Professionals and NRI Wing becomes the Professionals' Wing; the NRI Wing is
      // seeded as a new committee. Its seats and the people in them stay; a name or purpose already edited is kept.
      if (!(db.settings.chartFixes || []).includes(SPLIT_NRI)) {
        const plan = partyCommittees.find((p) => p.key === "wing-professionals")!;
        for (const c of db.committees.filter((x) => x.key === "wing-professionals")) {
          if (c.name.includes("Professionals and NRI Wing")) c.name = c.name.replace("Professionals and NRI Wing", plan.name);
          if (c.purpose === "Doctors, engineers, teachers, Telugu people abroad.") c.purpose = plan.purpose;
          c.updatedAt = now();
        }
        const prof = db.committees.find((x) => !x.unitId && x.key === "wing-professionals");
        const nri = db.committees.find((x) => !x.unitId && x.key === "wing-nri");
        if (prof && nri) nri.order = prof.order + 0.5;
        db.settings.chartFixes = [...(db.settings.chartFixes || []), SPLIT_NRI];
      }
      // Founder, 25 Dec 2026: the NRI Wing is for people abroad; those in other Indian states get their own wing.
      if (!(db.settings.chartFixes || []).includes(NRI_ABROAD)) {
        const nri = db.committees.find((x) => !x.unitId && x.key === NRI_WING);
        if (nri?.purpose === "Telugu people living abroad or in other states: support networks, expert advice and links back home.")
          Object.assign(nri, { purpose: partyCommittees.find((p) => p.key === NRI_WING)?.purpose, updatedAt: now() });
        db.settings.chartFixes = [...(db.settings.chartFixes || []), NRI_ABROAD];
      }
      // Founder's ask, 25 Dec 2026: committees in every country and city of the NRI Wing (seeded above from the plan).
      // The Gulf is put on hold. A City Coordinator added on a region before this moves to that city's committee;
      // a city with no committee keeps its seat. Nobody already appointed is removed.
      if (!(db.settings.chartFixes || []).includes(NRI_COMMITTEES)) {
        let moved = 0;
        for (const r of db.committees.filter((x) => !x.unitId && x.under === NRI_WING && x.seats.some((s) => s.title === "Region Head"))) {
          const plan = partyCommittees.find((p) => p.key === r.key);
          if (plan && r.purpose?.startsWith("For example ")) r.purpose = plan.purpose;
          if (r.key === NRI_GULF) r.phase = ON_HOLD;
          if (r.key === NRI_GULF) continue;
          for (const seat of r.seats.filter((s) => s.title.startsWith("City Coordinator, "))) {
            const city = db.committees.find((x) => !x.unitId && x.key === nriCityKey(seat.title.slice("City Coordinator, ".length)));
            const to = city?.seats.find((s) => s.title === "City Coordinator");
            if (!to || to.name) continue;
            if (seat.name) Object.assign(to, { name: seat.name, memberId: seat.memberId, memberNo: seat.memberNo, since: seat.since, letterId: seat.letterId });
            r.seats = r.seats.filter((s) => s.id !== seat.id);
            if (seat.name) moved++;
            city!.updatedAt = now();
          }
          r.updatedAt = now();
        }
        db.settings.chartFixes = [...(db.settings.chartFixes || []), NRI_COMMITTEES];
        if (moved) audit(db, { actor: u.email, action: "committee.move", target: "NRI Wing", detail: `${moved} City Coordinators to their city committees` });
      }
      // Founder's decision, 25 Dec 2026 (told of the legal risk): the Gulf gets its committees and is no longer on hold.
      // City Coordinators added on the Gulf region move to their city committee, as in the other regions.
      if (!(db.settings.chartFixes || []).includes(GULF_OPEN)) {
        for (const c of db.committees.filter((x) => !x.unitId && x.under === NRI_WING && x.phase === ON_HOLD)) Object.assign(c, { phase: undefined, updatedAt: now() });
        const gulf = db.committees.find((x) => !x.unitId && x.key === NRI_GULF);
        if (gulf) {
          if (gulf.purpose?.includes("On hold:")) gulf.purpose = partyCommittees.find((p) => p.key === NRI_GULF)?.purpose;
          for (const seat of gulf.seats.filter((s) => s.title.startsWith("City Coordinator, "))) {
            const city = db.committees.find((x) => !x.unitId && x.key === nriCityKey(seat.title.slice("City Coordinator, ".length)));
            const to = city?.seats.find((s) => s.title === "City Coordinator");
            if (!to || to.name) continue;
            if (seat.name) Object.assign(to, { name: seat.name, memberId: seat.memberId, memberNo: seat.memberNo, since: seat.since, letterId: seat.letterId });
            gulf.seats = gulf.seats.filter((s) => s.id !== seat.id);
            city!.updatedAt = now();
          }
          gulf.updatedAt = now();
        }
        db.settings.chartFixes = [...(db.settings.chartFixes || []), GULF_OPEN];
      }
      // Founder's map, 26 Dec 2026: the Legal Wing gets its new posts, party-wide and in the areas that already have one.
      // Open seats of the old plan go; a seat with a person in it stays, and so do seats and texts the Founder wrote.
      const useMapPosts = (wing: string, seatTitles: (type: UnitType) => string[], oldSeats: string[], oldPurpose: string) => {
        const plan = partyCommittees.find((p) => p.key === wing)!;
        for (const c of db.committees.filter((x) => x.key === wing)) {
          const unitType = c.unitId ? db.units.find((x) => x.id === c.unitId)?.type : undefined;
          const want = c.unitId ? (unitType ? seatTitles(unitType) : []) : expandSeats(plan.seats);
          if (!want.length) continue;
          const rest = [...c.seats];
          const seats = want.map((title) => {
            const at = rest.findIndex((s) => s.title === title);
            return at < 0 ? { id: newId(), title } : rest.splice(at, 1)[0];
          });
          c.seats = [...seats, ...rest.filter((s) => s.name || !oldSeats.includes(s.title))];
          if (c.purpose === oldPurpose) c.purpose = plan.purpose;
          c.updatedAt = now();
        }
      };
      if (!(db.settings.chartFixes || []).includes(LEGAL_MAP)) {
        useMapPosts(LEGAL_WING, legalSeatTitles, ["President", "Senior advocate", "Advocate", "Spokesperson (legal matters)"], "Lawyers for registration, notices, court cases and free legal help for members.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), LEGAL_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Legal Wing", detail: "Posts from the organisation map" });
      }
      // Founder's ask, 26 Dec 2026: the zones are divided by district and named. The numbered seats take the names; people in them stay.
      if (!(db.settings.chartFixes || []).includes(LEGAL_ZONE_NAMES)) {
        const zones = db.committees.find((x) => !x.unitId && x.key === LEGAL_ZONES);
        for (const z of legalZones) {
          const seat = zones?.seats.find((s) => s.title === zoneSeat(z.was));
          if (seat) seat.title = zoneSeat(z.name);
        }
        if (zones?.purpose === "Each guides about 7 districts and checks their work.") zones.purpose = partyCommittees.find((p) => p.key === LEGAL_ZONES)?.purpose;
        db.settings.chartFixes = [...(db.settings.chartFixes || []), LEGAL_ZONE_NAMES];
      }
      // Founder's map, 26 Dec 2026: the IT Wing gets its posts in the same way, and is formed now instead of in Phase 2.
      if (!(db.settings.chartFixes || []).includes(IT_MAP)) {
        useMapPosts(IT_WING, itSeatTitles, ["President", "Vice-President", "General Secretary", "Member"], "IT professionals who volunteer on apps, data and cyber safety.");
        const wing = db.committees.find((x) => !x.unitId && x.key === IT_WING);
        if (wing?.status === "planned") Object.assign(wing, { status: "active", phase: undefined });
        db.settings.chartFixes = [...(db.settings.chartFixes || []), IT_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "IT Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 26 Dec 2026: the Farmers' Wing gets its posts in the same way.
      if (!(db.settings.chartFixes || []).includes(FARMERS_MAP)) {
        useMapPosts(FARMERS_WING, farmersSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson", "On-screen presenter"], "Farmers, farm workers, water users.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), FARMERS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Farmers' Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 26 Dec 2026: the Students Wing gets its posts in the same way.
      if (!(db.settings.chartFixes || []).includes(STUDENTS_MAP)) {
        useMapPosts(STUDENTS_WING, studentsSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson", "On-screen presenter"], "College and university campuses.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), STUDENTS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Students Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 26 Dec 2026: the Youth Wing gets its posts in the same way.
      if (!(db.settings.chartFixes || []).includes(YOUTH_MAP)) {
        useMapPosts(YOUTH_WING, youthSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson", "On-screen presenter"], "Ages 18 to 35; jobs and skills campaign.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), YOUTH_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Youth Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 27 Dec 2026: the Professionals' Wing gets its posts in the same way, and is formed now instead of in Phase 2.
      if (!(db.settings.chartFixes || []).includes(PROFESSIONALS_MAP)) {
        useMapPosts(PROFESSIONALS_WING, professionalsSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson"], "Doctors, engineers, teachers, lawyers, chartered accountants and other professionals at home.");
        const wing = db.committees.find((x) => !x.unitId && x.key === PROFESSIONALS_WING);
        if (wing?.status === "planned") Object.assign(wing, { status: "active", phase: undefined });
        db.settings.chartFixes = [...(db.settings.chartFixes || []), PROFESSIONALS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Professionals' Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 27 Dec 2026: the Women's Wing gets its posts in the same way.
      if (!(db.settings.chartFixes || []).includes(WOMENS_MAP)) {
        useMapPosts(WOMENS_WING, womenSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson", "On-screen presenter"], "Women members, self-help groups, safety and dignity.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), WOMENS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Women's Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 27 Dec 2026: the Workers' Wing gets its posts in the same way, and is formed now instead of in Phase 2.
      if (!(db.settings.chartFixes || []).includes(WORKERS_MAP)) {
        useMapPosts(WORKERS_WING, workersSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson"], "Daily wage, gig and unorganised workers.");
        const wing = db.committees.find((x) => !x.unitId && x.key === WORKERS_WING);
        if (wing?.status === "planned") Object.assign(wing, { status: "active", phase: undefined });
        db.settings.chartFixes = [...(db.settings.chartFixes || []), WORKERS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Workers' Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 27 Dec 2026: the Traders and Small Business Wing gets its posts in the same way, and is agreed now instead of only suggested.
      if (!(db.settings.chartFixes || []).includes(TRADERS_MAP)) {
        useMapPosts(TRADERS_WING, tradersSeatTitles, ["President", "Vice-President", "General Secretary", "Member", "Spokesperson"], "Shopkeepers, small traders, MSME owners.");
        const wing = db.committees.find((x) => !x.unitId && x.key === TRADERS_WING);
        if (wing && (wing.status === "suggested" || wing.status === "planned")) Object.assign(wing, { status: "active", phase: undefined });
        db.settings.chartFixes = [...(db.settings.chartFixes || []), TRADERS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Traders and Small Business Wing", detail: "Posts from the organisation map" });
      }
      // Founder's map, 31 Dec 2026: the Ethics and Discipline Committee gets its two reserve members. Its seats and the people in them stay.
      if (!(db.settings.chartFixes || []).includes(ETHICS_MAP)) {
        useMapPosts(ETHICS, ethicsSeatTitles, [], "");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), ETHICS_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Ethics and Discipline Committee", detail: "Posts from the organisation map" });
      }
      // Founder's yes, 31 Dec 2026: the Appeals Tribunal and the Integrity Officer are agreed now instead of only suggested.
      if (!(db.settings.chartFixes || []).includes(ETHICS_BODIES)) {
        for (const c of db.committees) {
          if (c.unitId || (c.key !== "appeals-tribunal" && c.key !== "integrity-officer") || c.status !== "suggested") continue;
          Object.assign(c, { status: "active", phase: undefined });
          audit(db, { actor: u.email, action: "committee.update", target: c.name, detail: "Agreed by the Founder" });
        }
        db.settings.chartFixes = [...(db.settings.chartFixes || []), ETHICS_BODIES];
      }
      // Founder's map, 31 Dec 2026: the Research Team gets its posts in the same way. Open "Member" seats go; a person in one stays.
      if (!(db.settings.chartFixes || []).includes(RESEARCH_MAP)) {
        useMapPosts(RESEARCH, researchSeatTitles, ["Member"], "Issue research, data on the top three issues, manifesto drafts.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), RESEARCH_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Research Team", detail: "Posts from the organisation map" });
      }
      // Founder's map, 31 Dec 2026: the Training Team gets its posts in the same way. Open "Member" seats go; a person in one stays.
      if (!(db.settings.chartFixes || []).includes(TRAINING_MAP)) {
        useMapPosts(TRAINING, trainingSeatTitles, ["Member"], "Party school: courses for new members, booth workers, spokespeople and wings.");
        db.settings.chartFixes = [...(db.settings.chartFixes || []), TRAINING_MAP];
        audit(db, { actor: u.email, action: "committee.seed", target: "Training Team", detail: "Posts from the organisation map" });
      }
      db.settings.chartKeys = [...new Set([...(db.settings.chartKeys || []), ...partyCommittees.map((p) => p.key)])];
      return { committees: db.committees, units: db.units, toAdd: [], fixes: false };
    });
  }
  return { committees: all.committees, units: all.units };
}

/** The NRI Wing's committees by level: teams, regions, countries (parent = a region) and cities (parent = a country). */
function nriTree(committees: Committee[]) {
  const inside = committees.filter((c) => !c.unitId && c.under === NRI_WING).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  const regions = inside.filter((c) => c.seats.some((s) => s.title === "Region Head"));
  const regionKeys = new Set(regions.map((r) => r.key));
  const countries = inside.filter((c) => c.parent && regionKeys.has(c.parent));
  const countryKeys = new Set(countries.map((c) => c.key));
  const cities = inside.filter((c) => c.parent && countryKeys.has(c.parent));
  const placed = new Set([...regions, ...countries, ...cities]);
  return { teams: inside.filter((c) => !placed.has(c) && !c.parent), regions, countries, cities };
}

const seatOut = (x: Committee["seats"][number]) => ({ id: x.id, title: x.title, name: x.name, memberNo: x.memberNo, memberId: x.memberId });

/** A party-wide body's own committee, then its teams, those for later last. */
function teamsIn(u: AdminUser, committees: Committee[], key: string, level: TeamLevel, own: string) {
  const body = committees.find((c) => !c.unitId && c.key === key);
  const teams = committees
    .filter((c) => !c.unitId && c.under === key)
    .sort((a, b) => Number(a.status !== "active") - Number(b.status !== "active") || a.order - b.order);
  return [...(body ? [body] : []), ...teams].map((c) => ({
    id: c.id, level, name: c === body ? own : c.name, where: "", purpose: c.purpose,
    later: c.status === "active" ? undefined : (c.status === "planned" && c.phase) || statusLabels[c.status],
    seats: c.seats.map(seatOut), canEdit: mayEdit(u, c),
  }));
}

/** What a wing's organisation map shows: its own teams, the team of each area this person may see, and who may add teams. `person` finds the wing's seat on an area's own committee. */
function wingMap(u: AdminUser, committees: Committee[], units: OrgUnit[], wing: typeof SOCIAL_WING | typeof LEGAL_WING | typeof IT_WING | typeof FARMERS_WING | typeof STUDENTS_WING | typeof YOUTH_WING | typeof PROFESSIONALS_WING | typeof WOMENS_WING | typeof WORKERS_WING | typeof TRADERS_WING | typeof ETHICS | typeof RESEARCH | typeof TRAINING, person: RegExp) {
  const byId = new Map(units.map((x) => [x.id, x]));
  /** A place's parents, nearest first: "Kanchikacherla, Nandigama, NTR". */
  const above = (x: OrgUnit) => {
    const out: string[] = [];
    for (let p = byId.get(x.parentId || ""); p; p = byId.get(p.parentId || "")) out.push(p.name);
    return out.join(", ");
  };
  const inMyArea = committees.flatMap((c) => {
    const unit = c.unitId ? byId.get(c.unitId) : undefined;
    return unit && inScope(u, unit) ? [{ c, unit }] : [];
  });
  return {
    wing,
    teams: [
      ...teamsIn(u, committees, wing, "wing", wing === ETHICS ? "Main committee" : wing === RESEARCH || wing === TRAINING ? "Main team" : "Wing committee"),
      ...inMyArea
        // A college's, ward's, circle's, work group's or market group's team belongs to the constituency it is in.
        .filter(({ c }) => c.key === wing || c.under === wing)
        .map(({ c, unit }) => ({
          id: c.id, level: (c.under ? (wing === YOUTH_WING || wing === WOMENS_WING ? "ward" : wing === PROFESSIONALS_WING ? "circle" : wing === WORKERS_WING ? "group" : wing === TRADERS_WING ? "market" : "college") : unit.type) as TeamLevel, name: c.under ? c.name : unit.name, where: c.under ? `${unit.name}, ${above(unit)}` : above(unit), purpose: undefined, later: undefined,
          seats: c.seats.map(seatOut), canEdit: mayEdit(u, c),
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ],
    /** People in the wing's seat of an area's own committee. */
    incharges: inMyArea.flatMap(({ c, unit }) => {
      const x = c.key === "area" ? c.seats.find((s) => s.name && person.test(s.title)) : undefined;
      return x ? [{ level: unit.type, place: unit.name, name: x.name!, committeeId: c.id }] : [];
    }),
    /** Places already in the party chart, offered when a team is added. */
    places: units.filter((x) => ["constituency", "mandal", "village"].includes(x.type) && inScope(u, x)).map((x) => ({ id: x.id, type: x.type, name: x.name, parentId: x.parentId, state: x.state, district: x.district })),
    scope: { state: u.role === "founder" ? undefined : u.scopeState, district: u.role === "founder" ? undefined : u.scopeDistrict },
    canAddMain: can.editChart(u),
    canAddArea: wing === ETHICS ? can.editChart(u) : can.editOrg(u),
  };
}

/** A wing's map with its zone heads listed at the zone level. */
async function zonedWing(key: typeof LEGAL_WING | typeof IT_WING | typeof FARMERS_WING | typeof STUDENTS_WING | typeof YOUTH_WING | typeof PROFESSIONALS_WING | typeof WOMENS_WING | typeof WORKERS_WING | typeof TRADERS_WING | typeof ETHICS | typeof RESEARCH | typeof TRAINING, zonesKey: string, person: RegExp) {
  const u = await requireAdmin();
  if (!can.seeOrg(u)) redirect("/admin");
  const { committees, units } = await readyChart(u);
  const wing = wingMap(u, committees, units, key, person);
  const zones = committees.find((c) => !c.unitId && c.key === zonesKey)?.id;
  return { ...wing, lead: null, teams: wing.teams.map((t) => (t.id === zones ? { ...t, level: "zone" as TeamLevel } : t)) };
}

/** What the NRI Wing pages show about one committee. */
function nriPart(u: AdminUser, c: Committee) {
  return {
    id: c.id, key: c.key, name: c.name, purpose: c.purpose, status: c.status, phase: c.phase, canEdit: mayEdit(u, c),
    seats: c.seats.map((x) => ({ id: x.id, title: x.title, name: x.name, memberNo: x.memberNo, memberId: x.memberId })),
  };
}

export const adminViews = {
  /** Who is signed in. Null when nobody is (the login page uses this). */
  "admin.me": async () => {
    const u = await currentAdmin();
    return { me: u ? me(u) : null };
  },

  /** Side bar: the person, their role and the badge counts. */
  "admin.panel": async () => {
    const u = await requireAdmin();
    const counts = await read((db) => ({
      pending: db.members.filter((m) => m.status === "pending" && inScope(u, m)).length,
      msgs: db.messages.filter((m) => m.status === "new").length,
      grv: db.grievances.filter((g) => g.status === "new" && inScope(u, g)).length,
      skills: currentProfiles(db).filter((p) => p.status === "new" && inScope(u, p)).length,
      vols: db.volunteerApps.filter((a) => a.status === "new" && inScope(u, a)).length,
      facts: can.approveFacts(u) ? db.factChecks.filter((f) => f.status === "ready").length : 0,
      // Leaders approve; researchers see what they were asked for.
      research: db.research.filter((r) => (can.approveScripts(u) && r.status === "review") || (can.doResearch(u) && r.status === "asked")).length,
      scripts: can.approveScripts(u) ? db.scripts.filter((s) => s.status === "ready").length : 0,
      work: can.seeActivity(u) ? waitingFor(u, db).length : 0,
    }));
    const chatUnread = await unreadTotal(u).catch(() => 0);
    const legal = await legalWaiting(u).catch(() => 0);
    const social = await socialWaiting(u).catch(() => 0);
    const farmers = await farmersWaiting(u).catch(() => 0);
    const students = await studentsWaiting(u).catch(() => 0);
    const youth = await youthWaiting(u).catch(() => 0);
    const professionals = await professionalsWaiting(u).catch(() => 0);
    const women = await womenWaiting(u).catch(() => 0);
    const workers = await workersWaiting(u).catch(() => 0);
    const traders = await tradersWaiting(u).catch(() => 0);
    // Comments that the Social Media Wing sent to these two desks.
    const [toFacts, toLegal] = await Promise.all((["facts", "legal"] as const).map((to) => passedWaiting(u, to).then((l) => l.length, () => 0)));
    return { me: me(u), roleLabel: roleLabels[u.role], counts: { ...counts, facts: counts.facts + toFacts, legal: legal + toLegal, social, farmers, students, youth, professionals, women, workers, traders }, chatUnread };
  },

  "admin.dashboard": async () => {
    const u = await requireAdmin();
    return read((db) => {
      const members = db.members.filter((m) => inScope(u, m));
      const dayKey = (iso: string) => iso.slice(0, 10);
      const days: { day: string; count: number }[] = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
        days.push({ day: d, count: members.filter((m) => dayKey(m.createdAt) === d).length });
      }
      const byDistrict = new Map<string, number>();
      for (const m of members) byDistrict.set(`${m.district}|${m.state}`, (byDistrict.get(`${m.district}|${m.state}`) || 0) + 1);
      const today = new Date().toISOString().slice(0, 10);
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
      return {
        total: members.length,
        today: members.filter((m) => dayKey(m.createdAt) === today).length,
        week: members.filter((m) => m.createdAt >= weekAgo).length,
        verified: members.filter((m) => m.status === "verified").length,
        pending: members.filter((m) => m.status === "pending").length,
        founders: members.filter((m) => m.kind.includes("founder")).length,
        foundersAccepted: members.filter((m) => m.founderStage === "accepted").length,
        volunteers: members.filter((m) => m.kind.includes("volunteer")).length,
        msgsNew: db.messages.filter((m) => m.status === "new").length,
        ap: members.filter((m) => m.state === "AP").length,
        tg: members.filter((m) => m.state === "TG").length,
        days,
        top: [...byDistrict.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8),
        audit: can.seeAudit(u) ? db.audit.slice(0, 8) : [],
      };
    });
  },

  "admin.members": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeMembers(u)) return { allowed: false as const, rows: [], total: 0, pageSize: 50 };
    const PAGE = 50;
    const search = str(q, "q").trim().toLowerCase();
    const state = str(q, "state");
    const status = str(q, "status");
    const kind = str(q, "kind");
    const photo = str(q, "photo");
    const page = Math.max(1, Number(q.get("page")) || 1);
    return read((db) => {
      const list = db.members
        .filter((m) => inScope(u, m))
        .filter((m) => !state || m.state === state)
        .filter((m) => !status || m.status === status)
        .filter((m) => !kind || m.kind.includes(kind as "member"))
        .filter((m) => hasPhoto(m, photo))
        .filter((m) => !search || [m.name, m.mobile, m.memberNo, m.epic, m.district, m.village, ...(m.tags || [])].some((x) => x?.toLowerCase().includes(search)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const codes = byCode(db.members);
      return { allowed: true as const, rows: list.slice((page - 1) * PAGE, page * PAGE).map((m) => ({ ...memberRow(u, m), referredBy: referrerOut(u, codes, m) })), total: list.length, pageSize: PAGE };
    });
  },

  /** Who brings in new members: totals, the members with the most, and the newest people they brought. */
  "admin.referrals": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeMembers(u)) return { allowed: false as const };
    const search = str(q, "q").trim().toLowerCase();
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    return read((db) => {
      const codes = byCode(db.members);
      const counts = new Map<string, { joined: number; verified: number; last30: number }>();
      for (const m of db.members) {
        const by = m.referredBy ? codes.get(m.referredBy) : undefined;
        if (!by || by.id === m.id || m.status === "rejected") continue;
        const c = counts.get(by.id) || { joined: 0, verified: 0, last30: 0 };
        c.joined += 1;
        if (m.status === "verified") c.verified += 1;
        if (m.createdAt >= since) c.last30 += 1;
        counts.set(by.id, c);
      }
      const mine = db.members.filter((m) => inScope(u, m) && m.status !== "rejected");
      const joined = mine.filter((m) => m.referredBy && codes.has(m.referredBy));
      const inviting = db.members.filter((m) => inScope(u, m) && counts.has(m.id));
      // A search also finds members who have not brought anyone in yet, so staff can copy their link.
      const listed = (search ? mine.filter((m) => [m.name, m.memberNo, m.referralCode].some((x) => x.toLowerCase().includes(search))) : inviting)
        .map((m) => ({ id: m.id, name: m.name, memberNo: m.memberNo, district: m.district, code: m.referralCode, ...(counts.get(m.id) || { joined: 0, verified: 0, last30: 0 }) }))
        .sort((a, b) => b.joined - a.joined || b.verified - a.verified || a.name.localeCompare(b.name));
      return {
        allowed: true as const,
        stats: {
          people: mine.length,
          joined: joined.length,
          verified: joined.filter((m) => m.status === "verified").length,
          last30: joined.filter((m) => m.createdAt >= since).length,
          referrers: inviting.length,
        },
        referrers: listed.slice(0, 100),
        totalReferrers: listed.length,
        recent: joined
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 50)
          .map((m) => ({ id: m.id, name: m.name, memberNo: m.memberNo, district: m.district, status: m.status, createdAt: m.createdAt, referredBy: referrerOut(u, codes, m) })),
      };
    });
  },

  "admin.member": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    const photos = await photosOn();
    const id = str(q, "id");
    const m = await read((db) => db.members.find((x) => x.id === id));
    if (!m || !inScope(u, m) || !can.seeMembers(u)) notFound();
    await tx((db) => audit(db, { actor: u.email, action: "member.view", target: m.memberNo }));
    return read((db) => ({
      member: {
        ...m,
        mobile: mask(m.mobile, u),
        email: m.email && mask(m.email, u),
        epic: m.epic && mask(m.epic, u),
      },
      photosOn: photos,
      card: cardOf(m),
      review: can.verify(u) ? reviewer(u, db)(db.members.find((x) => x.id === m.id) || m) : null,
      volunteerApp: can.manageVolunteers(u) ? db.volunteerApps.filter((a) => a.memberId === m.id && inScope(u, a)).map((a) => ({ id: a.id, refNo: a.refNo }))[0] : undefined,
      skillsProfile: can.seeSkills(u) ? profileOfMember(db, m.id, (p) => inScope(u, p)) : undefined,
      referredBy: referrerOut(u, byCode(db.members), m),
      // Counts everyone; names only the people in the viewer's area.
      referred: broughtInBy(db.members, m).length,
      referredPeople: broughtInBy(db.members, m)
        .filter((x) => inScope(u, x))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((x) => ({ id: x.id, name: x.name, memberNo: x.memberNo, district: x.district, status: x.status })),
      canMessage: can.fullContact(u),
      unitPath: pathOf(db.units, m.unitId).map((x) => x.name).join(" / "),
      unitChoices: db.units
        .filter((x) => x.state === m.state && x.district === m.district && ["constituency", "mandal", "village", "booth"].includes(x.type))
        .map((x) => ({ id: x.id, label: `${unitLabels[x.type]}: ${pathOf(db.units, x.id).slice(2).map((p) => (p.code ? `${p.code}. ${p.name}` : p.name)).join(" / ")}` }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    }));
  },

  /** The verification desk: people to check, people we wait for, and the latest decisions. */
  "admin.verification": async (q: URLSearchParams) => {
    const u = await requireAdmin(["founder", "state_coordinator", "district_coordinator", "verification_officer"]);
    const LIMIT = 100;
    const tab = (["waiting", "decided", "photos"] as const).find((t) => t === q.get("tab")) || ("check" as const);
    return read((db) => {
      const mine = db.members.filter((m) => inScope(u, m));
      const lists = {
        check: mine.filter((m) => m.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
        waiting: mine.filter((m) => m.status === "needs_info").sort((a, b) => (a.verifiedAt || "").localeCompare(b.verifiedAt || "")),
        // People who have not been told yet come first.
        decided: mine
          .filter((m) => m.status === "verified" || m.status === "rejected")
          .sort((a, b) => Number(needsTelling(b)) - Number(needsTelling(a)) || (b.verifiedAt || "").localeCompare(a.verifiedAt || "")),
        photos: mine.filter((m) => m.photoNew && m.status !== "rejected").sort((a, b) => a.photoNew!.at.localeCompare(b.photoNew!.at)),
      };
      const codes = byCode(db.members);
      const review = reviewer(u, db);
      return {
        tab,
        counts: { check: lists.check.length, waiting: lists.waiting.length, decided: lists.decided.length, photos: lists.photos.length, untold: lists.decided.filter(needsTelling).length },
        rows: lists[tab].slice(0, LIMIT).map((m) => ({ ...memberRow(u, m), since: tab === "photos" ? m.photoNew!.at : m.status === "pending" ? m.createdAt : m.verifiedAt || m.createdAt, referredBy: referrerOut(u, codes, m), review: review(m) })),
        voterIdRequired: !!db.settings?.voterIdRequired,
      };
    });
  },

  "admin.audit": async () => {
    await requireAdmin(["founder"]);
    return { log: await read((db) => db.audit.slice(0, 500)) };
  },

  "admin.messages": async () => {
    const u = await requireAdmin(["founder", "state_coordinator"]);
    const msgs = await read((db) => db.messages.slice(0, 200));
    return { msgs: msgs.map((m) => ({ ...m, mobile: m.mobile && mask(m.mobile, u), email: m.email && mask(m.email, u) })) };
  },

  "admin.team": async () => {
    await requireAdmin(["founder"]);
    const places = (await socialOn().then((on) => (on ? listPlaces() : [])).catch(() => [])).filter((x) => x.constituency);
    return read((db) => {
      // Constituencies the party already knows, so that the same one is not written in two ways.
      const names = new Map(places.map((x) => [x.id, { district: x.district!, name: x.constituency! }]));
      for (const c of db.units) {
        const key = c.type === "constituency" && c.district ? placeKey(c.state, c.district, c.name) : "";
        if (key && !names.has(key)) names.set(key, { district: c.district!, name: tidyName(c.name) });
      }
      return { admins: db.admins.map(({ passwordHash: _, ...a }) => a), constituencies: [...names.values()] };
    });
  },

  "admin.grievances": async () => {
    const u = await requireAdmin();
    if (!can.grievances(u)) redirect("/admin");
    const all = await read((db) => db.grievances.filter((g) => inScope(u, g)));
    return {
      all: all.map((g) => ({
        id: g.id, ticketNo: g.ticketNo, category: g.category, description: g.description.slice(0, 300),
        village: g.village, mandal: g.mandal, district: g.district, status: g.status, createdAt: g.createdAt,
      })),
    };
  },

  "admin.grievance": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.grievances(u)) redirect("/admin");
    const id = str(q, "id");
    const g = await read((db) => db.grievances.find((x) => x.id === id));
    if (!g || !inScope(u, g)) notFound();
    await tx((db) => audit(db, { actor: u.email, action: "grievance.view", target: g.ticketNo }));
    return { g: { ...g, mobile: mask(g.mobile, u) }, canPass: (g.state === "AP" || g.state === "TG") && !g.passedTo && (await wingsOn()), canPassPro: await wingsOn("professionals"), canPassWomen: await wingsOn("women"), canPassWorkers: await wingsOn("workers"), canPassTraders: await wingsOn("traders") };
  },

  "admin.events": async () => {
    const u = await requireAdmin();
    if (!can.manageEvents(u)) redirect("/admin");
    const { events, tasks } = await read((db) => ({ events: db.events.filter((e) => inScope(u, e)), tasks: db.tasks }));
    const nowMs = Date.now();
    const withCount = events.map((e) => ({ ...e, staffed: tasks.filter((t) => t.eventId === e.id && t.status !== "dropped").length }));
    const upcoming = withCount.filter((e) => new Date(e.startsAt).getTime() >= nowMs - 6 * 3600e3).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const past = withCount.filter((e) => !upcoming.includes(e)).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
    return { upcoming, past };
  },

  "admin.event": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.manageEvents(u)) redirect("/admin");
    const id = str(q, "id");
    const data = await read((db) => {
      const e = db.events.find((x) => x.id === id);
      if (!e) return null;
      const tasks = db.tasks.filter((t) => t.eventId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const taken = new Set(tasks.filter((t) => t.status !== "dropped").map((t) => t.memberId));
      const pool = db.members
        .filter((m) => m.kind.includes("volunteer") && m.state === e.state && (!e.district || m.district === e.district) && inScope(u, m) && !taken.has(m.id))
        .map((m) => ({ id: m.id, name: m.name, district: m.district, skills: m.skills || [] }));
      return { e, tasks, pool };
    });
    if (!data || !inScope(u, data.e)) notFound();
    return { ...data, tasks: data.tasks.map(taskOut(u)) };
  },

  "admin.volunteers": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.manageVolunteers(u)) redirect("/admin");
    const skill = str(q, "skill");
    const district = str(q, "district");
    await readyVolunteerApps();
    const { vols, tasks, events, apps } = await read((db) => ({
      apps: db.volunteerApps.filter((a) => inScope(u, a)).length,
      vols: db.members.filter((m) => m.kind.includes("volunteer") && inScope(u, m)),
      tasks: db.tasks.filter((t) => inScope(u, t)),
      events: db.events.filter((e) => inScope(u, e) && e.status !== "cancelled"),
    }));
    const list = vols.filter((v) => (!skill || v.skills?.includes(skill)) && (!district || v.district === district));
    const open = tasks.filter((t) => t.status === "assigned" || t.status === "accepted").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      apps,
      total: vols.length,
      districts: [...new Set(vols.map((v) => v.district))].sort(),
      list: list.map((v) => {
        const mine = tasks.filter((t) => t.memberId === v.id);
        return {
          id: v.id, name: v.name, district: v.district, mobile: mask(v.mobile, u), hours: v.hours, skills: v.skills || [],
          done: mine.filter((t) => t.status === "done").length,
          open: mine.filter((t) => t.status === "assigned" || t.status === "accepted").length,
        };
      }),
      open: open.map(taskOut(u)),
      doneCount: tasks.filter((t) => t.status === "done").length,
      events: events.map((e) => ({ id: e.id, title: e.title.en })),
    };
  },

  /** Every volunteer application of the person's area, for the list and the PDFs. */
  "admin.volunteerApps": async () => {
    const u = await requireAdmin();
    if (!can.manageVolunteers(u)) redirect("/admin");
    await readyVolunteerApps();
    return read((db) => ({
      submissions: db.volunteerApps.filter((a) => inScope(u, a)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      letterhead: db.settings?.letterhead || {},
    }));
  },

  "admin.volunteerApp": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.manageVolunteers(u)) redirect("/admin");
    const id = str(q, "id");
    const app = await read((db) => db.volunteerApps.find((x) => x.id === id));
    if (!app || !inScope(u, app)) notFound();
    await tx((db) => audit(db, { actor: u.email, action: "volunteerapp.view", target: app.refNo }));
    return read((db) => {
      const m = db.members.find((x) => x.id === app.memberId);
      return {
        submission: app,
        member: m && inScope(u, m) ? { id: m.id, name: m.name, memberNo: m.memberNo, mobile: mask(m.mobile, u), mobileVerified: m.mobileVerified, volunteer: m.kind.includes("volunteer") } : null,
        letterhead: db.settings?.letterhead || {},
      };
    });
  },

  "admin.organisation": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeOrg(u)) redirect("/admin");
    const unitId = q.get("unit") || undefined;
    let units = await read((db) => db.units);
    if (!units.some((x) => x.type === "district")) {
      units = await tx((db) => {
        seedBaseUnits(db.units);
        return db.units;
      });
    }
    const members = await read((db) => db.members.map((m) => ({ state: m.state, district: m.district, unitId: m.unitId })));
    const boothsUnder = (id: string) => {
      const ids = subtreeIds(units, id);
      return units.filter((x) => ids.has(x.id) && x.type === "booth");
    };
    const pub = (x: OrgUnit) => ({ id: x.id, type: x.type, name: x.name, code: x.code, inchargeMemberId: x.inchargeMemberId, inchargeName: x.inchargeName });

    // District coordinators land on their own district.
    if (!unitId && u.scopeDistrict) {
      const mine = units.find((x) => x.type === "district" && x.district === u.scopeDistrict && x.state === u.scopeState);
      if (mine) redirect(`/admin/organisation?unit=${mine.id}`);
    }
    const unit = unitId ? units.find((x) => x.id === unitId) : undefined;
    if (unitId && (!unit || !inScope(u, unit))) redirect("/admin/organisation");

    if (!unit) {
      const visibleStates = (["AP", "TG"] as const).filter((s) => !u.scopeState || u.scopeState === s);
      return {
        unit: null,
        states: visibleStates.map((s) => {
          const st = units.find((x) => x.type === "state" && x.state === s)!;
          const districts = units.filter((x) => x.parentId === st.id).sort((a, b) => a.name.localeCompare(b.name));
          return {
            code: s,
            booths: units.filter((x) => x.type === "booth" && x.state === s).length,
            districts: districts.map((d) => {
              const b = boothsUnder(d.id);
              return { ...pub(d), booths: b.length, covered: b.filter((x) => x.inchargeMemberId).length, members: members.filter((m) => m.state === s && m.district === d.district).length };
            }),
          };
        }),
      };
    }

    const ids = subtreeIds(units, unit.id);
    const booths = boothsUnder(unit.id);
    const memberCount =
      unit.type === "state" ? members.filter((m) => m.state === unit.state).length
      : unit.type === "district" ? members.filter((m) => m.state === unit.state && m.district === unit.district).length
      : members.filter((m) => m.unitId && ids.has(m.unitId)).length;
    const children = units
      .filter((x) => x.parentId === unit.id)
      .sort((a, b) => (Number(a.code) || 0) - (Number(b.code) || 0) || a.name.localeCompare(b.name))
      .map((c) => ({ ...pub(c), booths: boothsUnder(c.id).length }));
    return {
      unit: { ...pub(unit), notes: unit.notes, inchargeMobile: can.fullContact(u) ? unit.inchargeMobile : undefined },
      path: pathOf(units, unit.id).map((p) => ({ id: p.id, name: p.name })),
      children,
      booths: booths.length,
      boothsCovered: booths.filter((x) => x.inchargeMemberId).length,
      memberCount,
      nextTypes: childTypes[unit.type],
      editable: can.editOrg(u) && inScope(u, unit),
      committees: await read((db) => db.committees.filter((c) => c.unitId === unit.id).map(committeeCard)),
      committeeName: areaCommitteeName[unit.type],
      wingOptions: ["state", "district", "constituency"].includes(unit.type)
        ? partyCommittees.filter((t) => localWingKeys.includes(t.key)).map((t) => ({ key: t.key, name: t.name }))
        : [],
    };
  },

  /** The party chart: every party-wide committee, and how far area committees have got at each level. */
  "admin.orgchart": async () => {
    const u = await requireAdmin();
    if (!can.seeOrg(u)) redirect("/admin");
    const { committees, units } = await readyChart(u);
    const visibleStates = (["AP", "TG"] as const).filter((s) => !u.scopeState || u.scopeState === s);
    return {
      committees: committees.filter((c) => !c.unitId && !c.under).sort((a, b) => a.order - b.order).map(committeeCard),
      states: visibleStates.map((s) => {
        const st = units.find((x) => x.type === "state" && x.state === s);
        return {
          code: s,
          name: places[s].en,
          // A district coordinator opens their own district; everyone else opens the state.
          unitId: st && inScope(u, st) ? st.id : units.find((x) => x.type === "district" && x.state === s && x.district === u.scopeDistrict)?.id,
          openLabel: st && inScope(u, st) ? "Open" : `Open ${u.scopeDistrict ?? ""}`.trim(),
          levels: (["state", "district", "constituency", "mandal", "village", "booth"] as const).map((type) => {
            const ids = new Set(units.filter((x) => x.state === s && x.type === type).map((x) => x.id));
            const formed = committees.filter((c) => c.kind === "area" && c.unitId && ids.has(c.unitId));
            return { type, units: ids.size, formed: formed.length, complete: formed.filter((c) => c.seats.every((x) => x.name)).length };
          }),
        };
      }),
      canEdit: can.editChart(u),
    };
  },

  /** The social media teams with their seats: the IT Team's (main party), the wing's own, and one for each area. */
  "admin.socialwing": async () => {
    const u = await requireAdmin();
    if (!can.seeOrg(u)) redirect("/admin");
    const { committees, units } = await readyChart(u);
    const leadCommittee = committees.find((c) => !c.unitId && c.key === "founding-committee");
    const lead = leadCommittee?.seats.find((x) => x.title === teamOf[IT_TEAM].lead);
    const wing = wingMap(u, committees, units, SOCIAL_WING, /social media/i);
    return {
      ...wing,
      lead: leadCommittee && lead ? { ...seatOut(lead), committeeId: leadCommittee.id } : null,
      teams: [...teamsIn(u, committees, IT_TEAM, "main", "Department committee"), ...wing.teams],
    };
  },

  /** The Legal Wing with its seats: its committee and teams, the Zone Legal Heads, and one team for each area. */
  "admin.legalwing": async () => zonedWing(LEGAL_WING, LEGAL_ZONES, /legal/i),

  /** The IT Wing with its seats, like the Legal Wing. */
  "admin.itwing": async () => zonedWing(IT_WING, IT_ZONES, /\bIT\b/),

  /** The Farmers' Wing with its seats, like the Legal Wing. */
  "admin.farmerswing": async () => zonedWing(FARMERS_WING, FARMERS_ZONES, /farmers/i),

  /** The Students Wing with its seats, like the Legal Wing, and its college teams. */
  "admin.studentswing": async () => zonedWing(STUDENTS_WING, STUDENTS_ZONES, /students/i),

  /** The Youth Wing with its seats, like the Legal Wing, and its ward teams. */
  "admin.youthwing": async () => zonedWing(YOUTH_WING, YOUTH_ZONES, /youth/i),

  /** The Professionals' Wing with its seats, like the Legal Wing, and its town circles. */
  "admin.professionalswing": async () => zonedWing(PROFESSIONALS_WING, PROFESSIONALS_ZONES, /professionals/i),

  /** The Women's Wing with its seats, like the Legal Wing, and its ward teams. */
  "admin.womenswing": async () => zonedWing(WOMENS_WING, WOMENS_ZONES, /women/i),

  /** The Workers' Wing with its seats, like the Legal Wing, and its work groups. */
  "admin.workerswing": async () => zonedWing(WORKERS_WING, WORKERS_ZONES, /workers' wing/i),

  /** The Traders and Small Business Wing with its seats, like the Legal Wing, and its market groups. */
  "admin.traderswing": async () => zonedWing(TRADERS_WING, TRADERS_ZONES, /traders/i),

  /** The Ethics and Discipline Committee with its office, zones and area posts, and the two bodies it works with. */
  "admin.ethics": async () => {
    const map = await zonedWing(ETHICS, ETHICS_ZONES, /ethics/i);
    const bodies = await read((db) => ["appeals-tribunal", "integrity-officer"].flatMap((key) => {
      const c = db.committees.find((x) => !x.unitId && x.key === key);
      return c ? [{ id: c.id, name: c.name, purpose: c.purpose, seats: c.seats.length, status: c.status }] : [];
    }));
    return { ...map, bodies };
  },

  /** The Research Team with its subject and work teams, zones and area posts. */
  "admin.researchteam": async () => zonedWing(RESEARCH, RESEARCH_ZONES, /research/i),

  /** The Training Team with its ten teams, zones and area posts. */
  "admin.trainingteam": async () => zonedWing(TRAINING, TRAINING_ZONES, /training/i),

  /** The NRI Wing: its own committee, its teams, and its regions with their countries. */
  "admin.nriwing": async () => {
    const u = await requireAdmin();
    if (!can.seeOrg(u)) redirect("/admin");
    const { committees } = await readyChart(u);
    const nri = nriTree(committees);
    const wing = committees.find((c) => !c.unitId && c.key === NRI_WING);
    const filled = (c: Committee) => c.seats.filter((x) => x.name).length;
    return {
      wing: wing ? nriPart(u, wing) : null,
      teams: nri.teams.map((c) => nriPart(u, c)),
      regions: nri.regions.map((r) => ({
        ...nriPart(u, r),
        onHold: r.phase === ON_HOLD,
        countries: nri.countries.filter((c) => c.parent === r.key).map((c) => {
          const cities = nri.cities.filter((x) => x.parent === c.key);
          return {
            id: c.id, name: c.name, cities: cities.length, smallCities: c.seats.filter((x) => x.title.startsWith("City Coordinator, ")).length,
            filled: filled(c) + cities.reduce((n, x) => n + filled(x), 0), seats: c.seats.length + cities.reduce((n, x) => n + x.seats.length, 0),
          };
        }),
      })),
      canEdit: can.editChart(u),
    };
  },

  /** One NRI Wing country: its committee and its city committees. */
  "admin.nricountry": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeOrg(u)) redirect("/admin");
    const { committees } = await readyChart(u);
    const nri = nriTree(committees);
    const c = nri.countries.find((x) => x.id === q.get("id"));
    if (!c) notFound();
    const region = nri.regions.find((r) => r.key === c!.parent);
    return {
      country: nriPart(u, c!),
      region: region ? { id: region.id, name: region.name } : null,
      onHold: c!.phase === ON_HOLD || region?.phase === ON_HOLD,
      cities: nri.cities.filter((x) => x.parent === c!.key).map((x) => nriPart(u, x)),
    };
  },

  "admin.committee": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeOrg(u)) redirect("/admin");
    const found = await read((db) => {
      const c = db.committees.find((x) => x.id === q.get("id"));
      if (!c) return null;
      const unit = c.unitId ? db.units.find((x) => x.id === c.unitId) : undefined;
      const ids = new Set(c.seats.map((x) => x.letterId).filter(Boolean));
      return {
        c, unit, path: unit ? pathOf(db.units, unit.id).map((p) => ({ id: p.id, name: p.name })) : [],
        letters: db.letters.filter((l) => ids.has(l.id)),
        letterhead: db.settings?.letterhead || {},
      };
    });
    if (!found) notFound();
    const { c, unit, path, letters, letterhead } = found!;
    if (unit && !inScope(u, unit)) redirect("/admin/organisation");
    return {
      committee: { ...committeeCard(c), purpose: c.purpose, seatList: c.seats, unitName: unit?.name, unitType: unit?.type },
      path,
      canEdit: mayEdit(u, c),
      /** Appointment letters of the people in the seats, so the page can download them. */
      letters,
      letterhead,
      canOpenLetters: can.letters(u),
      /** The committee's own letterhead, and each seated person's personal letterhead. */
      unitHead: unitHead(c, unit),
      personHeads: Object.fromEntries(c.seats.filter((x) => x.name?.trim()).map((x) => [x.id, personHead(c, x, unit)])),
    };
  },

  /** Application forms built in the control room, newest first, with how many people applied. */
  "admin.forms": async () => {
    const u = await requireAdmin();
    if (!can.seeApplicants(u)) redirect("/admin");
    return read((db) => ({
      canManage: can.manageForms(u),
      joinOptional: joinOptional(db.settings),
      joinOrder: joinOrder(db.settings?.joinOrder),
      forms: [...db.appForms]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((f) => ({
          id: f.id, slug: f.slug, title: f.title, status: f.status, questions: f.fields.length, updatedAt: f.updatedAt,
          applications: db.appSubmissions.filter((x) => x.formId === f.id).length,
          unread: db.appSubmissions.filter((x) => x.formId === f.id && x.status === "new").length,
        })),
    }));
  },

  /** One form with its questions and every application sent through it (for the list and the PDFs). */
  "admin.form": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeApplicants(u)) redirect("/admin");
    const id = str(q, "id");
    if (id === "new") {
      if (!can.manageForms(u)) redirect("/admin/forms");
      return { form: null, submissions: [], canManage: true, letterhead: await read((db) => db.settings?.letterhead || {}) };
    }
    return read((db) => {
      const form = db.appForms.find((f) => f.id === id);
      if (!form) notFound();
      return {
        form,
        canManage: can.manageForms(u),
        submissions: db.appSubmissions.filter((x) => x.formId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        letterhead: db.settings?.letterhead || {},
      };
    });
  },

  "admin.formSubmission": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.seeApplicants(u)) redirect("/admin");
    const id = str(q, "id");
    const sub = await read((db) => db.appSubmissions.find((x) => x.id === id));
    if (!sub) notFound();
    await tx((db) => audit(db, { actor: u.email, action: "appsubmission.view", target: sub.refNo }));
    return read((db) => ({ submission: sub, formSlug: db.appForms.find((f) => f.id === sub.formId)?.slug || "", letterhead: db.settings?.letterhead || {} }));
  },

  "admin.news": async () => {
    const u = await requireAdmin();
    if (!can.editContent(u)) redirect("/admin");
    return read((db) => ({ posts: mergePosts(db).map(({ id, title, date, status }) => ({ id, title, date, status })) }));
  },

  "admin.websiteContent": async () => {
    const u = await requireAdmin();
    if (!can.editContent(u)) redirect("/admin");
    return read((db) => {
      const { noticeTe, noticeEn, founderQuoteTe, founderQuoteEn } = db.settings || {};
      return { settings: { noticeTe, noticeEn, founderQuoteTe, founderQuoteEn } };
    });
  },

  "admin.post": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.editContent(u)) redirect("/admin");
    const id = str(q, "id");
    if (id === "new") return { post: null };
    const p = await read((db) => mergePosts(db).find((x) => x.id === id));
    if (!p) notFound();
    return { post: p };
  },

  /** One member's membership card. Holds no phone, email or voter ID number. */
  "admin.card": async (q: URLSearchParams) => {
    const u = await requireAdmin();
    if (!can.memberCards(u)) redirect("/admin");
    const id = str(q, "id");
    if (!id) return { card: null };
    const m = await read((db) => db.members.find((x) => x.id === id));
    if (!m || !inScope(u, m)) notFound();
    return { card: cardOf(m) };
  },

  /** Letters kept on the letterhead, newest first, and the contact lines printed at the foot. */
  "admin.letters": async () => {
    const u = await requireAdmin();
    if (!can.letters(u)) redirect("/admin");
    return read((db) => ({
      letters: [...db.letters].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      letterhead: db.settings?.letterhead || {},
      heads: letterHeads(db),
      canManage: can.manageLetters(u),
      signName: u.name,
    }));
  },

  /** Video scripts, newest change first. */
  "admin.videos": async () => {
    const u = await requireAdmin();
    if (!can.makeVideos(u)) redirect("/admin");
    return read((db) => ({ videos: [...db.videos].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }));
  },

  "admin.teamRoom": async () => {
    const u = await requireAdmin();
    return {
      me: u.id,
      staff: staffOf(await team()),
      callsReady: !!(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET),
      canModerate: u.role === "founder",
    };
  },
};
