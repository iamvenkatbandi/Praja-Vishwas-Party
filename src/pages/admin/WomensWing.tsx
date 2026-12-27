import { HeartHandshake, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { WOMENS_WING, WOMENS_ZONES } from "@/lib/org-plan";
import { womenLevels, womenPanels, womenZoneSeat } from "@/lib/women-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(WOMENS_WING, WOMENS_ZONES, womenLevels);
const link = "font-semibold text-teal-700 hover:text-teal-900";

/** The Women's Wing's organisation map, from the main wing to the village, ward and booth, where teams are added and women are appointed. */
export default function WomensWing() {
  const data = useView("admin.womenswing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Women's Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Women&rsquo;s Wing</span>
      </nav>
      <PageHead title="Women's Wing" sub="Safety, rights, self-help groups, work, health and pensions, and women who are ready to lead. Every post is held by a woman. Open a team to appoint women, or add the team of a place." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="Women in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village, ward and booth teams" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<HeartHandshake className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and twelve teams.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={womenLevels} zoneHead="Zone Women's Head" zoneSeat={womenZoneSeat}
        zoneNote="Each zone also has a Zone Women's Trainer, a trained Zone Counsellor for hard cases, a Women Candidates' Guide and a Zone Woman Lawyer who explains rights."
        above={{
          village: <Group name="Village group" of="village" under="mandal" />,
          ward: <Group name="Ward group" of="ward" under="constituency" />,
        }}
      />
      <Stem />
      <Level name="Polling booth" role="Inside the party's booth team" count="2 women in each" tone="gold">
        <div className="p-4 text-sm text-ink">
          <h3 className="font-semibold">Booth women</h3>
          <p className="mt-0.5 text-xs text-muted">Two women in every booth team. Each one keeps in touch with about 50 homes near the booth, all year. One of them can be the young woman from the Youth Wing. They are not counted in the full plan.</p>
          <p className="mt-3 text-xs">To record them, open the booth&rsquo;s committee from the Party Chart and appoint them as two of its booth volunteers.</p>
        </div>
      </Level>

      <p className="mt-4 text-sm text-muted">
        Women who hold a post in the <Link href="/admin/farmers-wing/map" className={link}>Farmers&rsquo; Wing</Link>, <Link href="/admin/students-wing/map" className={link}>Students Wing</Link>, <Link href="/admin/youth-wing/map" className={link}>Youth Wing</Link> or <Link href="/admin/professionals-wing/map" className={link}>Professionals&rsquo; Wing</Link> stay there. One woman holds one post, and all of them meet together once a month.
      </p>
      <WingPanels panels={womenPanels} note="The people numbers are the plan. The number of town and city wards is not added yet, so the page does not show a target for ward teams. Do not write a woman's private problem on this page." />
    </div>
  );
}

/** The best leader guides a group of places near her own, without an extra person. */
function Group({ name, of, under }: { name: string; of: string; under: string }) {
  return (
    <Level name={name} role={`Keeps every ${of} active`} count={`About 5 ${of}s in each`} tone="gold">
      <div className="p-4 text-sm text-ink">
        <h3 className="font-semibold">{name.replace("group", "Group")} Leader</h3>
        <p className="mt-0.5 text-xs text-muted">The best {of} leader guides about 5 {of}s. This is not an extra person, so it is not counted.</p>
        <p className="mt-3 text-xs">To record one, open the {under}&rsquo;s team and add a seat, like &ldquo;{name.replace("group", "Group")} Leader, Group 1&rdquo;.</p>
      </div>
    </Level>
  );
}
