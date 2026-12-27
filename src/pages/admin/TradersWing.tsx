import { Store, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { TRADERS_WING, TRADERS_ZONES } from "@/lib/org-plan";
import { tradersLevels, tradersPanels, tradersZoneSeat } from "@/lib/traders-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(TRADERS_WING, TRADERS_ZONES, tradersLevels);
const link = "font-semibold text-teal-700 hover:text-teal-900";

/** The Traders and Small Business Wing's organisation map, from the main wing to the village, the market group and the booth, where teams are added and people are appointed. */
export default function TradersWing() {
  const data = useView("admin.traderswing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Traders and Small Business Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Traders and Small Business Wing</span>
      </nav>
      <PageHead title="Traders and Small Business Wing" sub="Licences, tax, loans, safety and fair rules for every shop, street vendor and small factory. It never collects money from shops. Open a team to appoint people, or add the team of a place or a market group." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village teams, ward leaders, market groups and booths" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Store className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel, eight teams for kinds of business and seven teams that help every business.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={tradersLevels} zoneHead="Zone Traders' Head" zoneSeat={tradersZoneSeat}
        zoneNote="Each zone also has a Zone Traders' Trainer, a Zone Tax Guide who is an accountant, a Zone Loan Guide and a Zone Women in Business Leader."
        above={{
          village: (
            <Helper name="Village group" role="Keeps every village active" count="About 5 villages in each" who="Village Group Leader"
              does="The best village leader guides about 5 villages. This is not an extra person, so it is not counted."
              how="To record one, open the mandal's team and add a seat, like “Village Group Leader, Group 1”." />
          ),
          market: (
            <Helper name="Town and city ward" role="Starts the market groups" count="1 trader in every ward" who="Ward Traders' Leader"
              does="Starts market groups in the ward and visits them every month. Guided by the constituency's Town teams in-charge."
              how="To record one, open the constituency's team and add a seat with the town and ward, like “Ward Traders' Leader, Nandigama Ward 5”. Ward leaders are not counted in the full plan." />
          ),
        }}
      />
      <Stem />
      <Helper name="Polling booth" role="Inside the party's booth team" count="1 trader in each" who="Booth trader"
        does="One trader in every booth team keeps in touch with the shops and vendors near the booth, all year. This is not a separate team, and is not counted in the full plan."
        how="To record one, open the booth's committee from the Party Chart and appoint the trader as one of its booth volunteers." />

      <p className="mt-4 text-sm text-muted">
        Starting a first business under 35 stays with the <Link href="/admin/youth-wing/map" className={link}>Youth Wing</Link>, home business and self-help groups with the <Link href="/admin/womens-wing/map" className={link}>Women&rsquo;s Wing</Link>, farmers who sell their crop with the <Link href="/admin/farmers-wing/map" className={link}>Farmers&rsquo; Wing</Link>, and the pay and safety of shop staff, loaders and drivers with the <Link href="/admin/workers-wing/map" className={link}>Workers&rsquo; Wing</Link>. One person holds one post.
      </p>
      <WingPanels panels={tradersPanels} note="The people numbers are the plan. The number of wards and market groups is not fixed, so the page does not show a target for them. Do not write a trader's private problem, tax details or bank details on this page." />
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
