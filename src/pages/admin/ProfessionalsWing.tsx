import { Stethoscope, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { PROFESSIONALS_WING, PROFESSIONALS_ZONES } from "@/lib/org-plan";
import { professionalsLevels, professionalsPanels, professionalsZoneSeat } from "@/lib/professionals-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(PROFESSIONALS_WING, PROFESSIONALS_ZONES, professionalsLevels);

/** The Professionals' Wing's organisation map, from the main wing to the village and the town circle, where teams are added and people are appointed. */
export default function ProfessionalsWing() {
  const data = useView("admin.professionalswing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Professionals' Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Professionals&rsquo; Wing</span>
      </nav>
      <PageHead title="Professionals' Wing" sub="Doctors, teachers, engineers, IT staff, lawyers, accountants and farm experts who give free help in every mandal and expert advice to the party. Open a team to appoint people, or add the team of a place or a town circle." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting village contacts, expert teams and town circles" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Stethoscope className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and eleven teams.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={professionalsLevels} zoneHead="Zone Professionals Head" zoneSeat={professionalsZoneSeat}
        zoneNote="Each zone also has an Expert Link, who sends a specialist where one is needed, a Zone Professionals Trainer and a Council Elections in-charge."
        above={{
          village: (
            <Helpers name="Expert teams" role="Bring the experts to the villages" count="5 experts for about 5 villages" people={[
              ["Expert Team of 5", "A doctor or nurse, a teacher, an engineer, a lawyer and an accountant. They are members who give time."],
              ["Village Group Leader", "The best village contact guides about 5 villages. This is not an extra person."],
            ]} how="To record them, open the mandal's team and add a seat for each. They are not counted in the full plan." />
          ),
        }}
      />
      <Stem />
      <Helpers name="Ward" role="Closest to town families" count="1 Ward Contact in each ward" people={[["Ward Contact", "A professional who knows the ward's problems and who can help."]]} how="To record one, open the constituency's team and add a seat with the town and ward, like “Ward Contact, Nandigama Ward 5”. Ward Contacts are not counted in the full plan." />
      <Stem />
      <Helpers name="Polling booth" role="Inside the party's booth team" count="No new post" people={[["The party's booth team", "Tells the Village or Ward Contact who needs help, and which graduates and teachers can register for council elections."]]} />

      <p className="mt-4 text-sm text-muted">
        Lawyers who work on the party&rsquo;s cases belong to the <Link href="/admin/legal-wing/map" className="font-semibold text-teal-700 hover:text-teal-900">Legal Wing</Link>. IT staff who work on the party&rsquo;s apps and data belong to the <Link href="/admin/it-wing" className="font-semibold text-teal-700 hover:text-teal-900">IT Wing</Link>.
      </p>
      <WingPanels panels={professionalsPanels} note="The people numbers are the plan. The number of town circles and wards is not fixed, so the page does not show a target for them. Ask the Legal Wing about anybody whose service rules are not clear." />
    </div>
  );
}

/** People of the plan who have no team of their own on this page. */
function Helpers({ name, role, count, people, how }: { name: string; role: string; count: string; people: [string, string][]; how?: string }) {
  return (
    <Level name={name} role={role} count={count} tone="gold">
      <div className="space-y-3 p-4 text-sm text-ink">
        {people.map(([who, does]) => (
          <div key={who}>
            <h3 className="font-semibold">{who}</h3>
            <p className="mt-0.5 text-xs text-muted">{does}</p>
          </div>
        ))}
        {how && <p className="text-xs">{how}</p>}
      </div>
    </Level>
  );
}
