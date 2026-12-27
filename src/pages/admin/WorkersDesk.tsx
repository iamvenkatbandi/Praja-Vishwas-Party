import { useState } from "react";
import { CalendarDays, HardHat, LifeBuoy, Siren } from "lucide-react";
import Link from "@/components/Link";
import { setWorkersElection } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { accidentSteps, isAccident, workerCallTypes, workerTypes, type WorkerType } from "@/lib/workers";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { listLink, placeOf } from "./wingParts";
import { PassedNote } from "./wingPassParts";
import { NewWorkerCall, WORKERS, WorkerRowItem, WorkersHead, WorkersNotOn, stateNames, type WorkerRow } from "./workersParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.workersdesk">;

function ActionRow({ c, today }: { c: WorkerRow; today: string }) {
  return (
    <li>
      <Link href={`${WORKERS}/problems/${c.id}`} className={listLink}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.title}</span>
          <span className="block text-[13px] text-muted">{[isAccident(c) && "Accident", placeOf(c), c.people > 1 && `${c.people} workers`, c.holder].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.waits.late ? "Late" : c.step !== null && c.step < 2 ? "Today" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: Desk["five"]; month: string }) {
  const list = [[n.active, "Active villages, wards and work groups"], [n.meetings, "Meetings held"], [n.cards, "Workers who got a card"], [n.cases, "Pay and accident cases closed"], [n.people ? `${n.women} of ${n.people}` : "None yet", "Women in the local teams"]];
  return (
    <Card title={`The wing's 5 numbers, ${monthName(month)}`}>
      <dl className="grid gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {list.map(([v, k]) => <div key={k} className="flex flex-col"><dt className="order-2 text-[13px] text-muted">{k}</dt><dd className="font-display text-xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
    </Card>
  );
}

function ElectionCard({ d }: { d: Desk }) {
  const list = d.states.filter((x) => x.canSet);
  if (!list.length) return null;
  return (
    <Card title="Election time">
      <p className="text-sm">Stops taking names for worker cards, and a card camp then needs a yes from the Legal Wing. Help with pay and accidents goes on. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must confirm what else has to stop.</p>
      <ul className="mt-3 divide-y divide-line">
        {list.map((x) => (
          <li key={x.state} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="w-32 font-semibold">{states[x.state].en}</span><Pill tone={x.election ? "red" : "grey"}>{x.election ? "On" : "Off"}</Pill>
            <ActForm run={setWorkersElection} hidden={{ state: x.state, on: x.election ? "no" : "yes" }} button={x.election ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={x.election ? "Is the election over? Names will be taken again." : "Stop taking names for worker cards in this state?"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function WorkersToday() {
  const now = useNow("admin.workersdesk");
  const d = useView("admin.workersdesk");
  const today = dayIST(now);
  const n = d.numbers;
  // A family that nobody met yet comes before everything else.
  const first = (c: WorkerRow) => Number(c.step !== null && c.step < 2);
  const waiting = d.cases.filter((c) => c.waits).sort((a, b) => first(b) - first(a) || Number(b.waits!.late) - Number(a.waits!.late) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !c.waits && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const elections = d.states.filter((x) => x.election).map((x) => x.state);
  const some = d.camps.length + d.meetings.length + coming.length + d.back + d.ending + d.redGroups + d.redTeams + Number(!!d.report);
  const line = (href: string, text: string, pill: string, tone: "gold" | "teal" | "red" = "gold") => <li><Link href={`${WORKERS}/${href}`} className={listLink}><span className="min-w-0 flex-1 font-semibold text-ink">{text}</span><Pill tone={tone}>{pill}</Pill></Link></li>;
  return (
    <div className="pb-8">
      <WorkersHead title="Workers' Wing" sub="For every worker, member or not. It is not a trade union: no strikes, no fees, and never a share of a claim." actions={d.canAdd && <NewWorkerCall />} />
      {!d.on ? <WorkersNotOn /> : (
        <div className="space-y-6">
          {elections.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {stateNames(elections)}.</b> No names are taken for worker cards. Help with pay and accidents goes on.</p>}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Accidents that need action" value={n.accidents} icon={<Siren className="size-4" />} tone={n.accidents ? "dark" : "default"} />
            <StatCard label="Problems waiting for an answer" value={n.waiting} icon={<LifeBuoy className="size-4" />} />
            <StatCard label="Card camps in 7 days" value={n.camps} icon={<CalendarDays className="size-4" />} />
            <StatCard label="Active work groups" value={n.groups} hint="did something this month or last month" icon={<HardHat className="size-4" />} />
          </div>
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. Only the Workers&rsquo; Wing can open the records.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                {waiting.length > 12 && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in <Link href={`${WORKERS}/accidents`} className="font-semibold text-teal-700 underline">Accidents</Link> and <Link href={`${WORKERS}/calls`} className="font-semibold text-teal-700 underline">Help calls</Link>.</p>}
              </Card>
              <Card title="Coming up">
                {some ? (
                  <ul className="divide-y divide-line">
                    {d.camps.map((x) => (
                      <li key={x.id}>
                        <Link href={`${WORKERS}/camps`} className={listLink}>
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">Card camp, {x.spot}</span><span className="block text-[13px] text-muted">{[x.district, x.office ? "labour office is told" : "labour office is not told yet", x.helpers && `${x.helpers} helper${x.helpers === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</span></span>
                          {x.day < today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={x.day} today={today} />}
                        </Link>
                      </li>
                    ))}
                    {d.meetings.map((x) => (
                      <li key={x.id}>
                        <Link href={`${WORKERS}/groups`} className={listLink}>
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">Meeting, {x.name}</span><span className="block text-[13px] text-muted">{[x.district, x.meets].filter(Boolean).join(" · ")}</span></span>
                          {x.next < today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={x.next} today={today} />}
                        </Link>
                      </li>
                    ))}
                    {coming.map((c) => <ActionRow key={c.id} c={c} today={today} />)}
                    {d.back > 0 && line("camps", `${d.back} card application${d.back === 1 ? "" : "s"} came back`, "Send again")}
                    {d.ending > 0 && line("camps", `${d.ending} card${d.ending === 1 ? " ends" : "s end"} this month or next month`, "Remind")}
                    {d.redGroups > 0 && line("groups", `${d.redGroups} work group${d.redGroups === 1 ? "" : "s"} in red`, "Choose a new leader", "red")}
                    {d.redTeams > 0 && line("teams", `${d.redTeams} team${d.redTeams === 1 ? "" : "s"} in red`, "Choose a new leader", "red")}
                    {d.report && line(`report?month=${d.report}`, `Monthly report for ${monthName(d.report)}`, "Ready to share", "teal")}
                  </ul>
                ) : <p className="text-sm text-muted">Nothing in the next 7 days.</p>}
              </Card>
            </div>
          )}
          <FiveNumbers n={d.five} month={d.month} />
          <ElectionCard d={d} />
        </div>
      )}
    </div>
  );
}

type Show = "open" | "late" | "closed";
const showNames: Record<Show, string> = { open: "Open", late: "Late", closed: "Closed" };
const stepNames = [...Object.values(accidentSteps), "Until it is settled"];

function CaseList({ title, sub, accident }: { title: string; sub: string; accident: boolean }) {
  const now = useNow("admin.workersdesk");
  const d = useView("admin.workersdesk");
  const [show, setShow] = useState<Show | "">("open");
  const [pick, setPick] = useState("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const all = d.cases.filter((c) => isAccident(c) === accident);
  const fits = (c: WorkerRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : wingOpen(c) && (k === "open" || !!c.waits?.late));
  const text = (c: WorkerRow) => `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`.toLowerCase();
  const found = all.filter((c) => fits(c, show) && (!pick || (accident ? String(c.step) === pick : c.type === pick)) && text(c).includes(words));
  return (
    <div className="pb-8">
      <WorkersHead title={title} sub={sub} actions={d.canAdd && <NewWorkerCall accident={accident} />} />
      {!d.on ? <WorkersNotOn /> : (
        <Card title={`${title} (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} placeholder="Search by number, words or place" className={cx(input, "w-full sm:w-96")} />
            <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label={accident ? "Step" : "Kind of problem"} className={input}>
              <option value="">{accident ? "All steps" : "All problems"}</option>
              {accident ? stepNames.map((k, i) => <option key={k} value={i}>{k}</option>) : workerCallTypes.map((k: WorkerType) => <option key={k} value={k}>{workerTypes[k]}</option>)}
            </select>
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => <WorkerRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{all.length ? "Nothing found. Try another word or status." : "No records yet."}</p>}
          {!accident && <PassedNote list={d.passed} words={words} />}
        </Card>
      )}
    </div>
  );
}

export const WorkersCalls = () => <CaseList title="Help calls" sub="Pay, removal from work, PF and ESI papers, gig work and worker cards. Every problem gets an answer in 7 days. Workers of one employer with the same problem share one record." accident={false} />;
export const WorkersAccidents = () => <CaseList title="Accidents" sub="Meet the family the same day, collect the papers in a week, and help with the claim within a month. One named person stays with the family until it is settled." accident />;
