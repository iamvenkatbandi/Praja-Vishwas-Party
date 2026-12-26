import { Scale, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { legalLevels, legalPanels, zoneSeat } from "@/lib/legal-map";
import { LEGAL_WING, LEGAL_ZONES } from "@/lib/org-plan";
import { Stem } from "./OrgChart";
import { LegalTabs } from "./legalParts";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(LEGAL_WING, LEGAL_ZONES, legalLevels);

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
      <LegalTabs />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting reserve lawyers" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Scale className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and six expert teams. The teams make the plans and forms, and help every level with hard cases.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={legalLevels} zoneHead="Zone Legal Head" zoneSeat={zoneSeat}
      />
      <Stem />
      <Level name="Village and booth" role="Closest to the members" count="No new legal post" tone="gold">
        <p className="p-4 text-sm text-ink">The Village President and booth agents call the mandal or the helpline when a member needs legal help. On polling day booth agents call the constituency lawyer.</p>
      </Level>

      <WingPanels panels={legalPanels} note="The people numbers are the plan. The response times are the wing&rsquo;s own targets." />
    </div>
  );
}
