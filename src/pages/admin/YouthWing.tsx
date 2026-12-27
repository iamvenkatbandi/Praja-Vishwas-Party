import { HeartHandshake, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { YOUTH_WING, YOUTH_ZONES } from "@/lib/org-plan";
import { youthLevels, youthPanels, youthZoneSeat } from "@/lib/youth-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(YOUTH_WING, YOUTH_ZONES, youthLevels);

/** The Youth Wing's organisation map, from the main wing to the village, the ward and the booth, where teams are added and people are appointed. */
export default function YouthWing() {
  const data = useView("admin.youthwing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Youth Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Youth Wing</span>
      </nav>
      <PageHead title="Youth Wing" sub="For ages 18 to 35, not studying: jobs, skills, own business, safe work, sports and service. Open a team to appoint people, or add the team of a place or a ward." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village teams, ward teams and booth volunteers" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<HeartHandshake className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and nine teams.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={youthLevels} zoneHead="Zone Youth Head" zoneSeat={youthZoneSeat}
        zoneNote="Each zone also has an Employer Link, who asks companies for jobs, a Zone Trainer and a Zone Woman Leader."
        above={{
          village: <Group name="Village group" of="village" under="mandal" />,
          ward: <Group name="Ward group" of="ward" under="constituency" />,
        }}
      />
      <Stem />
      <Level name="Polling booth" role="Inside the party's booth team" count="2 youth volunteers in each" tone="gold">
        <div className="p-4 text-sm text-ink">
          <h3 className="font-semibold">Booth youth volunteers</h3>
          <p className="mt-0.5 text-xs text-muted">One young man and one young woman in every booth. Each one stays in touch with about 50 homes near the booth, all year. They are not counted in the full plan.</p>
          <p className="mt-3 text-xs">To record them, open the booth&rsquo;s committee from the Party Chart and appoint them as two of its booth volunteers.</p>
        </div>
      </Level>

      <p className="mt-4 text-sm text-muted">Students aged 18 and above belong to the <Link href="/admin/students-wing/map" className="font-medium text-teal-700 hover:text-teal-900">Students Wing</Link>, and move here after they pass out.</p>
      <WingPanels panels={youthPanels} note="The people numbers are the plan. The number of town and city wards is not added yet, so the page does not show a target for ward teams." />
    </div>
  );
}

/** The best leader guides a group of places near their own, without an extra person. */
function Group({ name, of, under }: { name: string; of: string; under: string }) {
  return (
    <Level name={name} role={`Keeps every ${of} active`} count={`About 5 ${of}s in each`} tone="gold">
      <div className="p-4 text-sm text-ink">
        <h3 className="font-semibold">{name.replace("group", "Group")} Leader</h3>
        <p className="mt-0.5 text-xs text-muted">The best {of} leader guides about 5 {of}s. This is not an extra person, so it is not counted.</p>
        <p className="mt-3 text-xs">To record one, open the {under}&rsquo;s team and add a seat for each group.</p>
      </div>
    </Level>
  );
}
