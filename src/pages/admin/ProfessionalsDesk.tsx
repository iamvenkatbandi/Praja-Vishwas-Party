import { useState } from "react";
import { CalendarDays, CircleHelp, Hourglass, Stethoscope } from "lucide-react";
import Link from "@/components/Link";
import { setProElection } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { councilSeats, expertJobs, proTypes, type ProType } from "@/lib/professionals";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { NewQuestion, PROS, ProHead, ProNotOn, ProRowItem, aboutPro, type ProRow } from "./professionalsParts";
import { listLink, placeOf } from "./wingParts";
import { PassedNote } from "./wingPassParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.prodesk">;

function ActionRow({ c, today }: { c: ProRow; today: string }) {
  return (
    <li>
      <Link href={`${PROS}/questions/${c.id}`} className={listLink}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.title}</span>
          <span className="block text-[13px] text-muted">{aboutPro(c)}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.waits.late ? "Late" : c.status === "closed" ? "Call today" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: Desk["five"]; month: string }) {
  const list = [
    [n.experts, "Members with job and degree checked"], [n.mandals, "Mandals that held a Service Day"], [n.helped, "People helped"],
    [n.villages, "Villages with an active contact"], [n.people ? `${Math.round((100 * n.women) / n.people)}%` : "None yet", "Women in the local teams"],
  ];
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
      <p className="text-sm">Stops taking names for loans, insurance and schemes, and stops Service Days unless the Legal Wing says yes to one. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must say if the council elections of early 2027 need the same pause.</p>
      <ul className="mt-3 divide-y divide-line">
        {list.map((x) => (
          <li key={x.state} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="w-32 font-semibold">{states[x.state].en}</span><Pill tone={x.election ? "red" : "grey"}>{x.election ? "On" : "Off"}</Pill>
            <ActForm run={setProElection} hidden={{ state: x.state, on: x.election ? "no" : "yes" }} button={x.election ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={x.election ? "Is the election over? Names will be taken again, and Service Days go on." : "Stop Service Days, and names for loans, insurance and schemes, in this state?"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function ProfessionalsToday() {
  const now = useNow("admin.prodesk");
  const d = useView("admin.prodesk");
  const today = dayIST(now);
  const n = d.numbers;
  const waiting = d.cases.filter((c) => c.waits).sort((a, b) => Number(b.waits!.late) - Number(a.waits!.late) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !c.waits && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const elections = d.states.filter((x) => x.election).map((x) => states[x.state].en);
  const some = d.days.length + coming.length + d.seats.length + d.toCheck + d.readyToAsk + d.red + Number(!!d.report);
  const line = (key: string, href: string, text: string, pill: string, tone: "gold" | "teal" | "red" = "gold", sub?: string) => (
    <li key={key}><Link href={`${PROS}/${href}`} className={listLink}><span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{text}</span>{sub && <span className="block text-[13px] text-muted">{sub}</span>}</span><Pill tone={tone}>{pill}</Pill></Link></li>
  );
  return (
    <div className="pb-8">
      <ProHead title="Professionals Wing" sub="The right expert for each question in 2 days, and one free Service Day in each mandal every month. Nobody pays for help." actions={d.canAdd && <NewQuestion />} />
      {!d.on ? <ProNotOn /> : (
        <div className="space-y-6">
          {elections.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {elections.join(" and ")}.</b> No names are taken for loans, insurance and schemes, and a Service Day needs a yes from the Legal Wing.</p>}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Questions with no expert yet" value={n.noExpert} icon={<CircleHelp className="size-4" />} tone={n.noExpert ? "dark" : "default"} />
            <StatCard label="Questions waiting for an answer" value={n.waiting} hint="an expert has them" icon={<Hourglass className="size-4" />} />
            <StatCard label="Service Days in 7 days" value={n.days} icon={<CalendarDays className="size-4" />} />
            <StatCard label="Experts ready to help" value={n.experts} hint="job and degree checked" icon={<Stethoscope className="size-4" />} />
          </div>
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. {n.red > 0 && `Teams in red: ${n.red}. `}Only the Professionals Wing can open the records, because they are private.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                {waiting.length > 12 && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in <Link href={`${PROS}/questions`} className="font-semibold text-teal-700 underline">Questions</Link>.</p>}
              </Card>
              <Card title="Coming up">
                {some ? (
                  <ul className="divide-y divide-line">
                    {d.days.map((x) => (
                      <li key={x.id}>
                        <Link href={`${PROS}/service-days`} className={listLink}>
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">Service Day, {x.mandal} mandal</span><span className={cx("block text-[13px]", x.doctor || x.day < today ? "text-muted" : "font-medium text-red-800")}>{[!x.doctor && "No doctor yet", x.jobs.length > 0 && `${x.jobs.map((j) => expertJobs[j]).join(", ")} said yes`].filter(Boolean).join(" · ")}</span></span>
                          {x.stopped ? <Pill tone="red">Ask the Legal Wing</Pill> : x.day < today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={x.day} today={today} />}
                        </Link>
                      </li>
                    ))}
                    {d.readyToAsk > 0 && line("ready", "experts", "Ready list for floods and cyclones", "Call them", "gold", `${d.readyToAsk} not asked for 3 months`)}
                    {d.toCheck > 0 && line("check", "experts", `${d.toCheck} expert${d.toCheck === 1 ? "" : "s"} to check`, "Job and degree")}
                    {coming.map((c) => <ActionRow key={c.id} c={c} today={today} />)}
                    {d.seats.length > 0 && line("seats", "council-voters", "Council voter forms", "Open now", "teal", d.seats.map((k) => councilSeats[k].name).join(" · "))}
                    {d.red > 0 && line("red", "teams", `${d.red} team${d.red === 1 ? "" : "s"} in red`, "Choose a new leader", "red")}
                    {d.report && line("report", `report?month=${d.report}`, `Monthly report for ${monthName(d.report)}`, "Ready to share", "teal")}
                  </ul>
                ) : <p className="text-sm text-muted">Nothing in the next days.</p>}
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

type Show = "open" | "late" | "back" | "closed";
const showNames: Record<Show, string> = { open: "Open", late: "Late", back: "Call back", closed: "Closed" };

/** Every question this person may open. */
export function ProfessionalsQuestions() {
  const now = useNow("admin.prodesk");
  const d = useView("admin.prodesk");
  const [show, setShow] = useState<Show | "">("open");
  const [type, setType] = useState<ProType | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const fits = (c: ProRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : k === "back" ? !wingOpen(c) && !!c.waits : k === "late" ? !!c.waits?.late : wingOpen(c));
  const all = d.cases.filter((c) => (!type || c.type === type) && `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`.toLowerCase().includes(words));
  const found = all.filter((c) => fits(c, show));
  return (
    <div className="pb-8">
      <ProHead title="Questions" sub="One question, one expert, one answer in 7 days. A month later we call once more and ask if it is solved. The other wings ask here for experts too." actions={d.canAdd && <NewQuestion />} />
      {!d.on ? <ProNotOn /> : (
        <Card title={`Questions (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search questions" placeholder="Search by number, words or place" className={cx(input, "w-full sm:w-96")} />
            <select value={type} onChange={(e) => setType(e.target.value as ProType | "")} aria-label="Kind of question" className={input}><option value="">All questions</option>{Object.entries(proTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => <ProRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{d.cases.length ? "Nothing found. Try another word or status." : "No questions yet."}</p>}
          <PassedNote list={d.passed} words={words} />
        </Card>
      )}
    </div>
  );
}
