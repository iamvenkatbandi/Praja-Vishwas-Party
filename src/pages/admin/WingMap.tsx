import type { ReactNode } from "react";
import type { ItLevel } from "@/lib/it-map";
import { legalZones, type LegalLevel } from "@/lib/legal-map";
import { expandSeats, partyCommittees } from "@/lib/org-plan";
import { states } from "@/lib/places";
import { placeCount, teamSize } from "@/lib/social-map";
import { Stem } from "./OrgChart";
import SocialTeams, { type WingData } from "./SocialTeams";
import { Card, cx } from "./ui";

/* The organisation map of a wing with zones: the Legal Wing, the IT Wing, the Farmers' Wing, the Students Wing, the Youth Wing, the Professionals' Wing, the Women's Wing, the Workers' Wing and the Traders Wing, and of the Ethics Committee, the Research Team and the Training Team. */

export const num = (n: number) => n.toLocaleString("en-IN");
const people = (n: number) => `${num(n)} ${n === 1 ? "person" : "people"}`;
const levelPeople = (l: LegalLevel | ItLevel) => placeCount(l) * teamSize(l);

/** Village, college, ward, circle, work group and market group people are helpers and team members outside the count of the full plan. */
const uncounted = (l: LegalLevel | ItLevel) => l.key === "village" || l.key === "college" || l.key === "ward" || l.key === "circle" || l.key === "group" || l.key === "market";

const planned = (match: (key: string, under?: string) => boolean) =>
  partyCommittees.filter((c) => match(c.key, c.under)).reduce((n, c) => n + expandSeats(c.seats).length, 0);

/** People in the plan: the main wing with its teams, the zone heads, and everyone down to the mandal. */
export function planPeople(wing: string, zones: string, levels: (LegalLevel | ItLevel)[]) {
  const main = planned((key, under) => key === wing || (under === wing && key !== zones));
  const zone = planned((key) => key === zones);
  return { main, zone, all: main + zone + levels.filter((l) => !uncounted(l)).reduce((n, l) => n + levelPeople(l), 0) };
}

/** One level of the map: its name on the left, what is there on the right. */
export function Level({ name, role, count, tone = "teal", children }: { name: string; role: string; count: string; tone?: "teal" | "gold"; children: ReactNode }) {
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

type MapProps = { data: WingData; main: ReactNode; mainPeople: number; zonePeople: number; levels: (LegalLevel | ItLevel)[]; zoneHead: string; zoneSeat: (zone: string) => string; zoneNote?: string; /** For a body that is not a wing. */ mainName?: string; mainRole?: string; zoneRole?: string; /** What is shown before a level. */ above?: Partial<Record<ItLevel["key"], ReactNode>> };

/** The main wing, then every level with its jobs, zones and teams. */
export function WingLevels({ data, main, mainPeople, zonePeople, levels, zoneHead, zoneSeat, zoneNote, above, mainName = "Main wing", mainRole = "Leads both states", zoneRole = "Links the state and its districts" }: MapProps) {
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <>
      <Level name={mainName} role={mainRole} count={people(mainPeople)}>
        <p className="p-4 text-sm text-ink">{main}</p>
        <SocialTeams level={{ key: "wing", name: mainName, places: null, jobs: [] }} data={data} />
      </Level>

      {levels.map((l) => (
        <div key={l.key}>
          <Stem />
          {above?.[l.key] && <>{above[l.key]}<Stem /></>}
          <Level name={l.name} role={l.role} count={"holders" in l ? (placeCount(l) ? `${num(placeCount(l))} ${l.holders}` : l.holders!) : people(levelPeople(l))} tone={l.key === "mandal" || uncounted(l) ? "gold" : "teal"}>
            <div className="p-4">
              <h3 className="mb-2 text-xs font-semibold text-muted">{people(teamSize(l))} in each {l.one}{placeCount(l) > 0 && `: ${num(l.places!.AP)} in Andhra Pradesh, ${num(l.places!.TG)} in Telangana`}</h3>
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
              <Level name="Zone" role={zoneRole} count={people(zonePeople)}>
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
                                <p className="mt-1.5 text-xs text-muted">{zoneHead}: {head ? <span className="font-semibold text-ink">{head}</span> : <span className="text-gold-600">Nobody yet</span>}</p>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    );
                  })}
                  {zoneNote && <p className="text-xs text-ink">{zoneNote}</p>}
                </div>
                <SocialTeams level={{ key: "zone", name: "Zone", places: null, jobs: [] }} data={data} />
              </Level>
            </>
          )}
        </div>
      ))}
    </>
  );
}

export function WingPanels({ panels, note }: { panels: { title: string; items: [string, string][] }[]; note: string }) {
  return (
    <>
      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {panels.map((p) => (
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
      <p className="mt-4 text-xs text-muted">{note}</p>
    </>
  );
}
