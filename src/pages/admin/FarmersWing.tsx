import { Sprout, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { farmersLevels, farmersPanels, farmersZoneSeat } from "@/lib/farmers-map";
import { FARMERS_WING, FARMERS_ZONES } from "@/lib/org-plan";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(FARMERS_WING, FARMERS_ZONES, farmersLevels);

/** The Farmers' Wing's organisation map, from the main wing to the village, where teams are added and people are appointed. */
export default function FarmersWing() {
  const data = useView("admin.farmerswing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Farmers' Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Farmers&rsquo; Wing</span>
      </nav>
      <PageHead title="Farmers' Wing (Rythu)" sub="Stands with land owners, tenant farmers and farm workers on everything about farming. Open a team to appoint people, or add the team of a place." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village teams and harvest volunteers" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Sprout className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and eight teams. The President is a working farmer.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={farmersLevels} zoneHead="Zone Farmers Head" zoneSeat={farmersZoneSeat}
        zoneNote="Each zone also has 3 Lead Crop Farmers, one expert farmer for each of its main crops. The Zone Farmers Head picks the crops with local farmers."
        above={{ village:
          <Level name="Village group" role="Keeps every village active" count="About 5 villages in each" tone="gold">
            <div className="p-4 text-sm text-ink">
              <h3 className="font-semibold">Group Leader</h3>
              <p className="mt-0.5 text-xs text-muted">The best Village Farmers Leader guides about 5 villages and calls their leaders every week. This is not an extra person, so it is not counted.</p>
              <p className="mt-3 text-xs">To record a Group Leader, open the mandal&rsquo;s team and add a seat for each group.</p>
            </div>
          </Level>
        }}
      />

      <p className="mt-4 text-sm text-muted">
        Problems that are not about farming, such as pensions and roads, go to the Public Grievance Wing. The <Link href="/admin/legal-wing" className="font-semibold text-teal-700 hover:text-teal-900">Legal Wing</Link> takes party matters only.
      </p>
      <WingPanels panels={farmersPanels} note="The people numbers are the plan. Hyderabad district is all city, so it is not counted. The 72-hour limit is for crops insured under the central crop insurance scheme (PMFBY): check that the scheme is running in the state. The other times are the wing&rsquo;s own targets." />
    </div>
  );
}
