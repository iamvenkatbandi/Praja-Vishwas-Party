import { GraduationCap, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { TRAINING, TRAINING_ZONES } from "@/lib/org-plan";
import { trainingLevels, trainingPanels, trainingZoneSeat } from "@/lib/training-map";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(TRAINING, TRAINING_ZONES, trainingLevels);

/** The Training Team's organisation map, from the main team to the mandal, where its people are appointed. */
export default function TrainingTeam() {
  const data = useView("admin.trainingteam");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Training Team" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Training Team</span>
      </nav>
      <PageHead title="Training Team" sub={`The party school. It teaches every member and leader the work of their post. ${data.canAddArea ? "Open a team to appoint people, or add the team of a state, district, constituency or mandal." : "Open a team to see its people."}`} />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main team to mandal" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<GraduationCap className="size-4" />} />
      </div>

      <WingLevels
        data={data} mainName="Main team" mainRole="Leads both states"
        main={<>The team works under the Vice-President. Ten teams each own one kind of lesson or work. The wings keep their own trainers for their own subjects, and those trainers learn how to teach here.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={trainingLevels} zoneHead="Zone Training Head" zoneSeat={trainingZoneSeat}
        zoneNote="Each zone also has a Trainers' Trainer, a Booth and Election Trainer, and a woman who prepares the women trainers."
      />
      <Stem />
      <Level name="Village, ward and booth" role="No training post" count="1 Learning Host in each" tone="gold">
        <p className="p-4 text-sm text-ink">In a village, one member of the Village Committee is the Learning Host. In a town ward, one person from a booth team. They gather people for a class once a month, play the spoken lessons on a phone, and send people&rsquo;s questions to this team. In each booth, the Booth President and the 5 volunteers finish the one-day booth course together and then practise a full voting day.</p>
      </Level>

      <WingPanels panels={trainingPanels} note="The people numbers, course lengths and time limits are the plan. The Legal Wing should check the booth and candidates' lessons before they are used. This page is only the map: courses and test results are not kept here." />
    </div>
  );
}
