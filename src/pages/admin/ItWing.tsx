import { MonitorSmartphone, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { itLevels, itPanels, itZoneSeat } from "@/lib/it-map";
import { IT_WING, IT_ZONES } from "@/lib/org-plan";
import { PageHead, StatCard } from "./ui";
import { WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(IT_WING, IT_ZONES, itLevels);

/** The IT Wing's organisation map, from the main wing to the village, where teams are added and people are appointed. */
export default function ItWing() {
  const data = useView("admin.itwing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="IT Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">IT Wing</span>
      </nav>
      <PageHead title="IT Wing" sub="Keeps the party's tools, member data and accounts working and safe, and gives phone help and training. Open a team to appoint people, or add the team of a place." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village helpers and reserve volunteers" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<MonitorSmartphone className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and seven expert teams. The Keys in-charge and the IT Team together hold the party&rsquo;s passwords.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={itLevels} zoneHead="Zone IT Head" zoneSeat={itZoneSeat}
      />

      <p className="mt-4 text-sm text-muted">
        The website, the member database and the main party&rsquo;s accounts belong to the <Link href="/admin/it-team" className="font-semibold text-teal-700 hover:text-teal-900">IT Team</Link>. Posts and videos from state to village are made by the <Link href="/admin/social-media-wing/map" className="font-semibold text-teal-700 hover:text-teal-900">Social Media Wing</Link>.
      </p>
      <WingPanels panels={itPanels} note="The people numbers are the plan. The 6-hour and 72-hour limits follow the CERT-In and data protection rules: ask a lawyer how they apply to the party. The other times are the wing&rsquo;s own targets." />
    </div>
  );
}
