import { Scale, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { ethicsLevels, ethicsPanels, ethicsZoneSeat } from "@/lib/ethics-map";
import { ETHICS, ETHICS_ZONES, statusLabels } from "@/lib/org-plan";
import { Stem } from "./OrgChart";
import { PageHead, StatCard } from "./ui";
import { Level, WingLevels, WingPanels, num, planPeople } from "./WingMap";

const plan = planPeople(ETHICS, ETHICS_ZONES, ethicsLevels);

/** The Ethics and Discipline Committee's organisation map, from the General Body to the constituency, where its people are appointed. */
export default function EthicsCommittee() {
  const data = useView("admin.ethics");
  const seats = data.teams.flatMap((t) => t.seats);
  return (
    <div className="pb-8">
      <AdminTitle title="Ethics and Discipline Committee" />
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap gap-1.5 text-sm text-muted">
        <Link href="/admin/organisation" className="hover:text-teal-700">Party Chart</Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-ink">Ethics and Discipline Committee</span>
      </nav>
      <PageHead title="Ethics and Discipline Committee" sub={`Hears complaints against any member or leader, including the President. ${data.canAddMain ? "Open a team to appoint people, or add the team of a state, district or constituency." : "It is independent, so only the Founder adds or changes its people."}`} />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="People in the full plan" value={num(plan.all)} hint="main committee to constituency" icon={<Users className="size-4" />} tone="dark" />
        <StatCard label="Appointed so far" value={num(seats.filter((s) => s.name).length)} hint={`${num(seats.length)} posts in the teams added${data.scope.state ? " that you can see" : ""}`} icon={<Scale className="size-4" />} />
      </div>

      <Level name="General Body" role="The party's highest body" count="Above this committee">
        <div className="p-4 text-sm text-ink">
          <p>The committee answers to the General Body. The President cannot change it, and removing one of its members needs a two-thirds vote of the General Body.</p>
          {data.bodies.length > 0 && (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {data.bodies.map((b) => (
                <li key={b.id} className="rounded-md border border-line p-3">
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link href={`/admin/organisation/committees/${b.id}`} className="font-semibold text-teal-700 hover:text-teal-900">{b.name}</Link>
                    <span className="text-xs text-muted">{b.status === "suggested" ? "Suggested, not agreed yet" : statusLabels[b.status]}</span>
                  </p>
                  {b.purpose && <p className="mt-1 text-xs text-muted">{b.purpose}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Level>
      <Stem />

      <WingLevels
        data={data} mainName="Main committee" mainRole="Hears cases against top leaders" zoneRole="Finds the facts for other zones"
        main={<>The committee: 5 people who decide, and 2 reserve members who sit in only when a member steps aside. At least 2 of the 5 are women. The Ethics Office and six teams do the work, but have no vote.</>}
        mainPeople={plan.main} zonePeople={plan.zone} levels={ethicsLevels} zoneHead="Zone Fact-Finder (woman)" zoneSeat={ethicsZoneSeat}
        zoneNote="Each zone also has a Zone Fact-Finder (man) and a Zone Rules Trainer. Fact-Finders are sent only to cases in other zones, so no one checks a friend or a rival."
      />
      <Stem />
      <Level name="Mandal, village, ward and booth" role="No ethics post" count="Poster and Listening Day" tone="gold">
        <p className="p-4 text-sm text-ink">There is no ethics post here, because people in the village would know who complained. The complaint number is on a poster in every village and ward, and the two Ethics Contacts of the constituency sit in every mandal once in 3 months. The rules are read aloud at a meeting every 3 months.</p>
      </Level>

      <WingPanels panels={ethicsPanels} note="The people numbers and the days are the plan. A lawyer must check these rules and put them in the party constitution before the first case. This page is only the map: do not write a complaint or a name of a person who complained here." />
    </div>
  );
}
