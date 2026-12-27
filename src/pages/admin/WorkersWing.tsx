import { HardHat, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { WORKERS_WING, WORKERS_ZONES } from "@/lib/org-plan";
import { workersLevels, workersPanels, workersZoneSeat } from "@/lib/workers-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(WORKERS_WING, WORKERS_ZONES, workersLevels);
const link = "font-semibold text-teal-700 hover:text-teal-900";

/** The Workers' Wing's organisation map, from the main wing to the village, the work group and the booth, where teams are added and people are appointed. */
export default function WorkersWing() {
  const data = useView("admin.workerswing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Workers' Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Workers&rsquo; Wing</span>
      </nav>
      <PageHead title="Workers' Wing" sub="Pay, government cards, safety at work and help after an accident, for every kind of worker. It is not a trade union. Open a team to appoint people, or add the team of a place or a work group." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village teams, ward leaders, work groups and booths" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<HardHat className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel, eight teams for kinds of work and six teams that help every worker.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={workersLevels} zoneHead="Zone Workers' Head" zoneSeat={workersZoneSeat}
        zoneNote="Each zone also has a Zone Workers' Trainer, a Zone Labour Lawyer for hard cases, a Zone Safety Guide who teaches safe work and a Zone Women Workers' Leader."
        above={{
          village: (
            <Helper name="Village group" role="Keeps every village active" count="About 5 villages in each" who="Village Group Leader"
              does="The best village leader guides about 5 villages. This is not an extra person, so it is not counted."
              how="To record one, open the mandal's team and add a seat, like “Village Group Leader, Group 1”." />
          ),
          group: (
            <Helper name="Town and city ward" role="Starts the work groups" count="1 worker in every ward" who="Ward Workers' Leader"
              does="Starts work groups in the ward and visits them every month. Guided by the constituency's Town teams in-charge."
              how="To record one, open the constituency's team and add a seat with the town and ward, like “Ward Workers' Leader, Nandigama Ward 5”. Ward leaders are not counted in the full plan." />
          ),
        }}
      />
      <Stem />
      <Helper name="Polling booth" role="Inside the party's booth team" count="1 worker in each" who="Booth worker"
        does="One worker in every booth team keeps in touch with about 50 workers' homes near the booth, all year. This is not a separate team, and is not counted in the full plan."
        how="To record one, open the booth's committee from the Party Chart and appoint the worker as one of its booth volunteers." />

      <p className="mt-4 text-sm text-muted">
        Farm workers and their pay stay with the <Link href="/admin/farmers-wing/map" className={link}>Farmers&rsquo; Wing</Link>, jobs and skills for workers under 35 with the <Link href="/admin/youth-wing/map" className={link}>Youth Wing</Link>, safety of women at work with the <Link href="/admin/womens-wing/map" className={link}>Women&rsquo;s Wing</Link>, and office and IT staff with the <Link href="/admin/professionals-wing/map" className={link}>Professionals&rsquo; Wing</Link>. One worker holds one post.
      </p>
      <WingPanels panels={workersPanels} note="The people numbers are the plan. The number of wards and work groups is not fixed, so the page does not show a target for them. Do not write a worker's private problem on this page." />
    </div>
  );
}

/** People who have no team of their own on this page, and how to record them. */
function Helper({ name, role, count, who, does, how }: { name: string; role: string; count: string; who: string; does: string; how: string }) {
  return (
    <Level name={name} role={role} count={count} tone="gold">
      <div className="p-4 text-sm text-ink">
        <h3 className="font-semibold">{who}</h3>
        <p className="mt-0.5 text-xs text-muted">{does}</p>
        <p className="mt-3 text-xs">{how}</p>
      </div>
    </Level>
  );
}
