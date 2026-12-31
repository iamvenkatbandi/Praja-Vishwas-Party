import { Search, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { RESEARCH, RESEARCH_ZONES } from "@/lib/org-plan";
import { researchLevels, researchPanels, researchZoneSeat } from "@/lib/research-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(RESEARCH, RESEARCH_ZONES, researchLevels);

/** The Research Team's organisation map, from the main team to the mandal, where its people are appointed. The work itself is on the Research page. */
export default function ResearchTeam() {
  const data = useView("admin.researchteam");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Research Team" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Research Team</span>
      </nav>
      <PageHead title="Research Team" sub={`Finds the facts first, so the party speaks with proof. ${data.canAddArea ? "Open a team to appoint people, or add the team of a state, district, constituency or mandal." : "Open a team to see its people."}`} />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main team to mandal" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Search className="size-4" />} />
      </div>

      <WingLevels
        data={data} mainName="Main team" mainRole="Leads both states"
        main={<>The team works under the Farmers and Policy Lead. Ten subject teams each know one subject deeply, with one researcher for Andhra Pradesh and one for Telangana. Eight work teams help every subject team.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={researchLevels} zoneHead="Zone Research Head" zoneSeat={researchZoneSeat}
        zoneNote="Each zone also has a Survey Trainer, and a Survey Checker who goes back to 1 in every 10 homes to see that the survey was real."
      />
      <Stem />
      <Level name="Village, ward and booth" role="No research post" count="1 Fact Helper in each" tone="gold">
        <p className="p-4 text-sm text-ink">In a village, one member of the Village Committee is the Fact Helper. In a town, one party volunteer in each ward. They keep one page of facts about the place, note prices, and send people&rsquo;s questions to this team. Once in 3 months the page is read aloud, and people correct it. A booth needs no one: its homes are picked by lot for a survey.</p>
      </Level>

      <WingPanels panels={researchPanels} note="The people numbers, answer times and survey sizes are the plan. The Legal Wing should check the survey and election rules before the first survey. This page is only the map: do not write survey answers here." />
    </div>
  );
}
