import type { ReactNode } from "react";
import { Scale, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { legalLevels, legalPanels, legalZones, zoneSeat, type LegalLevel } from "@/lib/legal-map";
import { LEGAL_WING, LEGAL_ZONES, expandSeats, partyCommittees } from "@/lib/org-plan";
import { states } from "@/lib/places";
import { placeCount, teamSize } from "@/lib/social-map";
import { Stem } from "./OrgChart";
import SocialTeams from "./SocialTeams";
import { Card, PageHead, StatCard, cx } from "./ui";

const num = (n: number) => n.toLocaleString("en-IN");
const people = (n: number) => `${num(n)} ${n === 1 ? "person" : "people"}`;

const planned = (match: (key: string, under?: string) => boolean) =>
  partyCommittees.filter((c) => match(c.key, c.under)).reduce((n, c) => n + expandSeats(c.seats).length, 0);
const mainPeople = planned((key, under) => key === LEGAL_WING || (under === LEGAL_WING && key !== LEGAL_ZONES));
const zonePeople = planned((key) => key === LEGAL_ZONES);
const levelPeople = (l: LegalLevel) => placeCount(l) * teamSize(l);
const allPeople = mainPeople + zonePeople + legalLevels.reduce((n, l) => n + levelPeople(l), 0);

/** One level of the map: its name on the left, what is there on the right. */
function Level({ name, role, count, tone = "teal", children }: { name: string; role: string; count: string; tone?: "teal" | "gold"; children: ReactNode }) {
  const gold = tone === "gold";
  return (
    <section aria-label={name} className={cx("overflow-hidden rounded-lg border bg-white lg:flex", gold ? "border-gold-400/70" : "border-teal-600/30")}>
      <header className={cx("p-4 lg:w-52 lg:shrink-0 lg:pt-5", gold ? "bg-gold-100 text-ink" : "bg-teal-900 text-white")}>
        <h2 className={cx("font-display text-xl font-semibold", !gold && "text-gold-400")}>{name}</h2>
        <p className={cx("text-xs", gold ? "text-ink/70" : "text-white/70")}>{role}</p>
        <p className="mt-3 text-sm font-semibold tabular-nums">{count}</p>
      </header>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** The Legal Wing's organisation map, from the main wing to the village, where teams are added and people are appointed. */
export default function LegalWing() {
  const data = useView("admin.legalwing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Legal Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Legal Wing</span>
      </nav>
      <PageHead title="Legal Wing" sub="For party leaders and members, on party matters only. Open a team to appoint people, or add the team of a state, district, constituency or mandal." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(allPeople)} hint="main wing to mandal, not counting reserve lawyers" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Scale className="size-4" />} />
      </div>

      <Level name="Main wing" role="Leads both states" count={people(mainPeople)}>
        <p className="p-4 text-sm text-ink">The wing committee, the Advisers&rsquo; Panel and six expert teams. The teams make the plans and forms, and help every level with hard cases.</p>
        <SocialTeams level={{ key: "wing", name: "Main wing", places: null, jobs: [] }} data={data} />
      </Level>

      {legalLevels.map((l) => (
        <div key={l.key}>
          <Stem />
          <Level name={l.name} role={l.role} count={people(levelPeople(l))} tone={l.key === "mandal" ? "gold" : "teal"}>
            <div className="p-4">
              <h3 className="mb-2 text-xs font-semibold text-muted">{people(teamSize(l))} in each {l.one}: {num(l.places!.AP)} in Andhra Pradesh, {num(l.places!.TG)} in Telangana</h3>
              <ul className={cx("grid gap-x-5 gap-y-3", l.jobs.length > 1 && "sm:grid-cols-2", l.jobs.length > 2 && "xl:grid-cols-3")}>
                {l.jobs.map((j) => (
                  <li key={j.title} className="text-xs leading-relaxed">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-teal-100 px-1 text-xs tabular-nums text-teal-800">{j.people}</span>
                      {j.title}
                    </span>
                    <span className="mt-0.5 block text-muted">{j.does}</span>
                  </li>
                ))}
              </ul>
              {l.note && <p className="mt-3 text-xs text-ink">{l.note}</p>}
            </div>
            <SocialTeams level={l} data={data} />
          </Level>
          {l.key === "state" && (
            <>
              <Stem />
              <Level name="Zone" role="Links the state and its districts" count={people(zonePeople)}>
                <div className="space-y-4 p-4">
                  {(["AP", "TG"] as const).map((s) => {
                    const zones = legalZones.filter((z) => z.state === s);
                    return (
                      <div key={s}>
                        <h3 className="mb-2 text-xs font-semibold text-muted">{states[s].en}: {zones.length} zones, {states[s].districts.length} districts</h3>
                        <ul className="grid gap-3 sm:grid-cols-2">
                          {zones.map((z) => {
                            const head = seats.find((x) => x.title === zoneSeat(z.name))?.name;
                            return (
                              <li key={z.name} className="rounded-md border border-line p-3">
                                <p className="flex items-baseline justify-between gap-2 text-sm font-semibold text-teal-900">{z.name} <span className="shrink-0 text-xs font-normal tabular-nums text-muted">{z.districts.length} districts</span></p>
                                <p className="mt-1 text-xs leading-relaxed text-ink">{z.districts.join(", ")}</p>
                                <p className="mt-1.5 text-xs text-muted">Zone Legal Head: {head ? <span className="font-semibold text-ink">{head}</span> : <span className="text-gold-600">Nobody yet</span>}</p>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
                <SocialTeams level={{ key: "zone", name: "Zone", places: null, jobs: [] }} data={data} />
              </Level>
            </>
          )}
        </div>
      ))}
      <Stem />
      <Level name="Village and booth" role="Closest to the members" count="No new legal post" tone="gold">
        <p className="p-4 text-sm text-ink">The Village President and booth agents call the mandal or the helpline when a member needs legal help. On polling day booth agents call the constituency lawyer.</p>
      </Level>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {legalPanels.map((p) => (
          <Card key={p.title} title={p.title}>
            <dl className="grid gap-3 sm:grid-cols-2">
              {p.items.map(([a, b]) => (
                <div key={a}>
                  <dt className="text-sm font-semibold text-teal-900">{a}</dt>
                  <dd className="text-xs text-muted">{b}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted">The people numbers are the plan. The response times are the wing&rsquo;s own targets.</p>
    </div>
  );
}
