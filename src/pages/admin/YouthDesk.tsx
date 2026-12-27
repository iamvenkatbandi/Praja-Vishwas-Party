import { useState } from "react";
import { BriefcaseBusiness, Droplet, IndianRupee, Lock, TriangleAlert } from "lucide-react";
import Link from "@/components/Link";
import { setYouthElection } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { youthCallTypes, youthTypes, type YouthType } from "@/lib/youth";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { ClosedNote, WingNotOn, listLink, placeOf } from "./wingParts";
import { PassedNote } from "./wingPassParts";
import { NewYouthCall, YOUTH, YouthHead, YouthRowItem, type YouthRow } from "./youthParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.youthdesk">;
const share = (n: number, of: number) => (of ? `${n} of ${of}` : "None yet");

function ActionRow({ c, today }: { c: YouthRow; today: string }) {
  return (
    <li>
      <Link href={`${YOUTH}/problems/${c.id}`} className={listLink}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.closed ? "Private record" : c.title}</span>
          {!c.closed && <span className="block text-[13px] text-muted">{[youthTypes[c.type], placeOf(c), c.holder].filter(Boolean).join(" · ")}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.waits.late ? "Late" : c.waits.text.endsWith("today") ? "Today" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: NonNullable<Desk["five"]>; month: string }) {
  const list = [
    [n.jobs, "People who got a job with our help"], [share(n.answered, n.answeredOf), "Problems answered in 7 days"], [n.teams, "Villages and wards with an active team"],
    [n.booths, "Booths with 2 youth volunteers"], [share(n.women, n.people), "Women in the local teams"],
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
      <p className="text-sm">Stops taking names for jobs, loans and courses. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must confirm what else has to stop, such as job fairs.</p>
      <ul className="mt-3 divide-y divide-line">
        {list.map((x) => (
          <li key={x.state} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="w-32 font-semibold">{states[x.state].en}</span><Pill tone={x.election ? "red" : "grey"}>{x.election ? "On" : "Off"}</Pill>
            <ActForm run={setYouthElection} hidden={{ state: x.state, on: x.election ? "no" : "yes" }} button={x.election ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={x.election ? "Is the election over? Names will be taken again." : "Stop taking names for jobs, loans and courses in this state?"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function YouthToday() {
  const now = useNow("admin.youthdesk");
  const d = useView("admin.youthdesk");
  const { me: u } = useView("admin.panel");
  const today = dayIST(now);
  const n = d.numbers;
  const waiting = d.cases.filter((c) => wingOpen(c) && c.waits).sort((a, b) => Number(b.waits!.late) - Number(a.waits!.late) || Number(b.waits!.text.endsWith("today")) - Number(a.waits!.text.endsWith("today")) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !c.waits && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const careOnly = u.role === "youth_care";
  const elections = d.states.filter((x) => x.election).map((x) => states[x.state].en);
  const list = d.fairs.length + coming.length + d.jobsToCheck + d.agentsToCheck + d.red + Number(!!d.report);
  const line = (href: string, text: string, pill: string, tone: "gold" | "teal" | "red" = "gold") => <li><Link href={`${YOUTH}/${href}`} className={listLink}><span className="min-w-0 flex-1 font-semibold text-ink">{text}</span><Pill tone={tone}>{pill}</Pill></Link></li>;
  return (
    <div className="pb-8">
      <YouthHead title="Youth Wing" sub="For everybody of 18 to 35 who is not studying, not only members. We help people try: we never take money and never promise a job." actions={d.canAdd && <NewYouthCall />} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          {elections.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {elections.join(" and ")}.</b> No names are taken for jobs, loans and courses.</p>}
          {careOnly ? <div className="grid gap-3 sm:grid-cols-2"><StatCard label="Private records open" value={n.private} icon={<Lock className="size-4" />} tone={n.private ? "dark" : "default"} /></div> : (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatCard label="Blood needed" value={n.blood} hint="calls open" icon={<Droplet className="size-4" />} tone={n.blood ? "dark" : "default"} />
              <StatCard label="Cheated by an agent" value={n.agents} hint="records open" icon={<TriangleAlert className="size-4" />} />
              <StatCard label="Unpaid wages" value={n.wages} hint="records open" icon={<IndianRupee className="size-4" />} />
              <StatCard label="Checked jobs open" value={n.jobs} icon={<BriefcaseBusiness className="size-4" />} />
            </div>
          )}
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. {n.red > 0 && `Teams in red: ${n.red}. `}Only the Youth Wing can open the records, because they are private.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                {waiting.length > 12 && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in <Link href={`${YOUTH}/calls`} className="font-semibold text-teal-700 underline">Help calls</Link>.</p>}
                <ClosedNote n={d.privateOpen} what="private record" who="the private help in-charges and the Wing President" />
              </Card>
              <div className="min-w-0 space-y-6">
                {d.warnings.length > 0 && (
                  <Card title="Fake job warnings">
                    <ul className="divide-y divide-line">
                      {d.warnings.map((a) => <li key={a.id}><Link href={`${YOUTH}/agents`} className={listLink}><span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{a.name}</span><span className="block text-[13px] text-muted">{[a.district, a.asked > 0 && `${a.asked} asked in 30 days`].filter(Boolean).join(" · ")}</span></span><Pill tone="red">{a.abroad && a.listed === "no" ? "Not on the list" : "Warning"}</Pill></Link></li>)}
                    </ul>
                  </Card>
                )}
                <Card title="Coming up">
                  {list ? (
                    <ul className="divide-y divide-line">
                      {d.fairs.map((f) => <li key={f.id}><Link href={`${YOUTH}/jobs`} className={listLink}><span className="min-w-0 flex-1"><span className="block font-semibold text-ink">Job fair, {f.constituency || f.district}</span>{f.spot && <span className="block text-[13px] text-muted">{f.spot}</span>}</span>{f.day < today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={f.day} today={today} />}</Link></li>)}
                      {d.jobsToCheck > 0 && line("jobs", `${d.jobsToCheck} job${d.jobsToCheck === 1 ? "" : "s"} to check`, "Call the employer")}
                      {d.agentsToCheck > 0 && line("agents", `${d.agentsToCheck} job agent${d.agentsToCheck === 1 ? "" : "s"} to look up`, "Government list")}
                      {coming.map((c) => <ActionRow key={c.id} c={c} today={today} />)}
                      {d.red > 0 && line("teams", `${d.red} team${d.red === 1 ? "" : "s"} in red`, "Choose a new leader", "red")}
                      {d.report && line(`report?month=${d.report}`, `Monthly report for ${monthName(d.report)}`, "Ready to share", "teal")}
                    </ul>
                  ) : <p className="text-sm text-muted">Nothing in the next 7 days.</p>}
                </Card>
              </div>
            </div>
          )}
          {d.five && <FiveNumbers n={d.five} month={d.month} />}
          <ElectionCard d={d} />
        </div>
      )}
    </div>
  );
}

type Show = "open" | "late" | "closed";
const showNames: Record<Show, string> = { open: "Open", late: "Late", closed: "Closed" };

/** Every problem this person may open. Private ones show only their number. */
export function YouthCalls() {
  const now = useNow("admin.youthdesk");
  const d = useView("admin.youthdesk");
  const { me: u } = useView("admin.panel");
  const [show, setShow] = useState<Show | "">("open");
  const [type, setType] = useState<YouthType | "private" | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const hasPrivate = d.cases.some((c) => c.closed);
  const careOnly = u.role === "youth_care";
  const fits = (c: YouthRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : wingOpen(c) && (k === "open" || !!c.waits?.late));
  const kind = (c: YouthRow) => !type || (type === "private" ? c.closed : !c.closed && c.type === type);
  const text = (c: YouthRow) => (c.closed ? c.caseNo : `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`).toLowerCase();
  const all = d.cases.filter((c) => kind(c) && text(c).includes(words));
  const found = all.filter((c) => fits(c, show));
  return (
    <div className="pb-8">
      <YouthHead title="Help calls" sub="Unpaid wages, job agents, blood, loans and courses. Every problem gets an answer in 7 days. Trouble with drugs or betting is private: the list shows only the number." actions={d.canAdd && <NewYouthCall />} />
      {!d.on ? <WingNotOn /> : (
        <Card title={`Help calls (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search help calls" placeholder={careOnly ? "Search by number" : "Search by number, words or place"} className={cx(input, "w-full sm:w-96")} />
            {!careOnly && (
              <select value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Kind of problem" className={input}>
                <option value="">All problems</option>
                {youthCallTypes.map((k) => <option key={k} value={k}>{youthTypes[k]}</option>)}
                {hasPrivate && <option value="private">Private records</option>}
              </select>
            )}
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => <YouthRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{d.cases.length ? "Nothing found. Try another word or status." : "No records yet."}</p>}
          <ClosedNote n={d.privateOpen} what="private record" who="the private help in-charges and the Wing President" />
          <PassedNote list={d.passed} words={words} />
        </Card>
      )}
    </div>
  );
}
