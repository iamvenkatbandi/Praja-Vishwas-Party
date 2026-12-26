import { GraduationCap, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { STUDENTS_WING, STUDENTS_ZONES } from "@/lib/org-plan";
import { studentsLevels, studentsPanels, studentsZoneSeat } from "@/lib/students-map";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(STUDENTS_WING, STUDENTS_ZONES, studentsLevels);

/** The Students Wing's organisation map, from the main wing to the college and the village, where teams are added and people are appointed. */
export default function StudentsWing() {
  const data = useView("admin.studentswing");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Students Wing" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Students Wing</span>
      </nav>
      <PageHead title="Students Wing" sub="For students aged 18 and above: fees, hostels, exams, careers and safety. Open a team to appoint people, or add the team of a place or a college." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main wing to mandal, not counting college teams and village helpers" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<GraduationCap className="size-4" />} />
      </div>

      <WingLevels
        data={data} main={<>The wing committee, the Advisers&rsquo; Panel and eight teams.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={studentsLevels} zoneHead="Zone Students Head" zoneSeat={studentsZoneSeat}
        zoneNote="Each zone also has a University Coordinator and 3 Course Leads: engineering and diploma, degree and PG, and medical, law and others."
        above={{
          college: (
            <Level name="College group" role="Keeps every college active" count="About 5 colleges in each" tone="gold">
              <div className="p-4 text-sm text-ink">
                <h3 className="font-semibold">College Group Leader</h3>
                <p className="mt-0.5 text-xs text-muted">The best College Student Leader guides about 5 nearby colleges. This is not an extra person, so it is not counted.</p>
                <p className="mt-3 text-xs">To record a College Group Leader, open the constituency&rsquo;s team and add a seat for each group.</p>
              </div>
            </Level>
          ),
        }}
      />

      <p className="mt-4 text-sm text-muted">People aged 18 to 35 who are not studying belong to the Youth Wing.</p>
      <WingPanels panels={studentsPanels} note="The people numbers are the plan. The number of colleges is from the All India Survey on Higher Education 2022-23. Check each college's own rules on student groups before starting a team there." />
    </div>
  );
}
