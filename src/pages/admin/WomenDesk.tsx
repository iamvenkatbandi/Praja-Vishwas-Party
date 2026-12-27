import { useState } from "react";
import { CalendarDays, LifeBuoy, PhoneCall, Lock, Users } from "lucide-react";
import Link from "@/components/Link";
import { setWomenElection } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { LEADERS_NEEDED, meetingKinds, spotName, womenCallTypes, womenTypes, type WomenType } from "@/lib/women";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { ClosedNote, listLink, placeOf } from "./wingParts";
import { PassedNote } from "./wingPassParts";
import { NewWomenCall, WOMEN, WomenHead, WomenNotOn, WomenRowItem, stateNames, type WomenRow } from "./womenParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.womendesk">;
const share = (n: number, of: number) => (of ? `${n} of ${of}` : "None yet");

function ActionRow({ c, today }: { c: WomenRow; today: string }) {
  return (
    <li>
      <Link href={`${WOMEN}/problems/${c.id}`} className={listLink}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.closed ? "Private help" : c.title}</span>
          {!c.closed && <span className="block text-[13px] text-muted">{[placeOf(c), c.people > 1 && `${c.people} women`, c.holder].filter(Boolean).join(" · ")}</span>}
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.waits.late ? "Late" : c.closed ? "Today" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: NonNullable<Desk["five"]>; month: string }) {
  const list = [
    [n.active, "Villages and wards with an active leader"], [n.meetings, "Meetings held"], [share(n.answered, n.answeredOf), "Help calls answered in 7 days"], [n.booths, "Booths with 2 women"], [n.ready, "Women ready to contest"],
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
      <p className="text-sm">Stops taking names for savings groups and small businesses. Private help never stops. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must confirm what else has to stop.</p>
      <ul className="mt-3 divide-y divide-line">
        {list.map((x) => (
          <li key={x.state} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="w-32 font-semibold">{states[x.state].en}</span><Pill tone={x.election ? "red" : "grey"}>{x.election ? "On" : "Off"}</Pill>
            <ActForm run={setWomenElection} hidden={{ state: x.state, on: x.election ? "no" : "yes" }} button={x.election ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={x.election ? "Is the election over? Names will be taken again." : "Stop taking names for savings groups and small businesses in this state?"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function WomenToday() {
  const now = useNow("admin.womendesk");
  const d = useView("admin.womendesk");
  const { me: u } = useView("admin.panel");
  const today = dayIST(now);
  const n = d.numbers;
  const waiting = d.cases.filter((c) => wingOpen(c) && c.waits).sort((a, b) => Number(b.closed) - Number(a.closed) || Number(b.waits!.late) - Number(a.waits!.late) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !c.waits && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const privateOpen = d.privateNos.filter((p) => p.open).length;
  const safetyOnly = u.role === "women_safety";
  const elections = d.states.filter((x) => x.election).map((x) => x.state);
  const untrained = d.numbersOnly ? [] : d.states.filter((x) => !x.safety).map((x) => x.state);
  const some = d.meetings.length + coming.length + d.short + d.booths + d.red + Number(!!d.report);
  const line = (href: string, text: string, pill: string, tone: "gold" | "teal" | "red" = "gold") => <li><Link href={`${WOMEN}/${href}`} className={listLink}><span className="min-w-0 flex-1 font-semibold text-ink">{text}</span><Pill tone={tone}>{pill}</Pill></Link></li>;
  return (
    <div className="pb-8">
      <WomenHead title="Women's Wing" sub="For every woman, member or not. Women answer, and each does the work herself. Nobody pays for help." actions={d.canAdd && <NewWomenCall closed={safetyOnly} />} />
      {!d.on ? <WomenNotOn /> : (
        <div className="space-y-6">
          {untrained.length > 0 && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>Private help is not open yet in {stateNames(untrained)}.</b> It needs a trained woman as Safety in-charge. The Founder adds her login in Team &amp; roles. Until then, give the caller 112, 181 and the One Stop Centre.</p>}
          {elections.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {stateNames(elections)}.</b> No names are taken for savings groups and small businesses. Private help goes on.</p>}
          <div className={cx("grid grid-cols-2 gap-3", !safetyOnly && (d.numbersOnly ? "md:grid-cols-3" : "xl:grid-cols-4"))}>
            {!d.numbersOnly && <StatCard label="Private calls to make today" value={n.toCall} icon={<PhoneCall className="size-4" />} tone={n.toCall ? "dark" : "default"} />}
            {safetyOnly ? <StatCard label="Private records open" value={n.private} icon={<Lock className="size-4" />} /> : (
              <>
                <StatCard label="Help calls waiting for an answer" value={n.waiting} icon={<LifeBuoy className="size-4" />} />
                <StatCard label="Meetings in 7 days" value={n.meetings} icon={<CalendarDays className="size-4" />} />
                <StatCard label="Teams in red" value={n.red} hint="no meeting or activity for 3 months" icon={<Users className="size-4" />} />
              </>
            )}
          </div>
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. Only the Women&rsquo;s Wing can open the records. Private help is not counted here.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting{privateOpen > 0 ? " for you" : ""}.</p>}
                {waiting.length > 12 && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in <Link href={`${WOMEN}/${safetyOnly ? "private" : "calls"}`} className="font-semibold text-teal-700 underline">{safetyOnly ? "Private help" : "Help calls"}</Link>.</p>}
                <ClosedNote n={privateOpen} what="private record" who="the Safety in-charges, the Wing President and the Founder" />
              </Card>
              <Card title="Coming up">
                {some ? (
                  <ul className="divide-y divide-line">
                    {d.meetings.map((m) => (
                      <li key={m.id}>
                        <Link href={`${WOMEN}/meetings`} className={listLink}>
                          <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{meetingKinds[m.kind]} meeting, {spotName(m)}</span><span className="block text-[13px] text-muted">{[m.mandal && `${m.mandal} mandal`, m.district, `topic: ${m.topic}`].filter(Boolean).join(" · ")}</span></span>
                          {m.day < today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={m.day} today={today} />}
                        </Link>
                      </li>
                    ))}
                    {coming.map((c) => <ActionRow key={c.id} c={c} today={today} />)}
                    {d.short > 0 && line("leaders", `${d.short} ${d.short === 1 ? "constituency has" : "constituencies have"} fewer than ${LEADERS_NEEDED} women ready to contest`, "Find and train")}
                    {d.booths > 0 && line("teams", `${d.booths} booth${d.booths === 1 ? "" : "s"} without 2 women`, "Ask the leaders")}
                    {d.red > 0 && line("teams", `${d.red} team${d.red === 1 ? "" : "s"} in red`, "Choose a new leader", "red")}
                    {d.report && line(`report?month=${d.report}`, `Monthly report for ${monthName(d.report)}`, "Ready to share", "teal")}
                  </ul>
                ) : <p className="text-sm text-muted">Nothing in the next 7 days.</p>}
              </Card>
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

function CaseList({ title, sub, closed }: { title: string; sub: string; closed: boolean }) {
  const now = useNow("admin.womendesk");
  const d = useView("admin.womendesk");
  const [show, setShow] = useState<Show | "">("open");
  const [type, setType] = useState<WomenType | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const all = d.cases.filter((c) => c.closed === closed);
  const fits = (c: WomenRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : wingOpen(c) && (k === "open" || !!c.waits?.late));
  const text = (c: WomenRow) => (c.closed ? c.caseNo : `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`).toLowerCase();
  const found = all.filter((c) => fits(c, show) && (!type || (!c.closed && c.type === type)) && text(c).includes(words));
  return (
    <div className="pb-8">
      <WomenHead title={title} sub={sub} actions={d.canAdd && <NewWomenCall closed={closed} />} />
      {!d.on ? <WomenNotOn /> : (
        <Card title={`${title} (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} placeholder={closed ? "Search by number" : "Search by number, words or place"} className={cx(input, "w-full sm:w-96")} />
            {!closed && (
              <select value={type} onChange={(e) => setType(e.target.value as WomenType | "")} aria-label="Kind of problem" className={input}>
                <option value="">All problems</option>
                {womenCallTypes.map((k) => <option key={k} value={k}>{womenTypes[k]}</option>)}
              </select>
            )}
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => <WomenRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{all.length ? "Nothing found. Try another word or status." : "No records yet."}</p>}
          {!closed && <PassedNote list={d.passed} words={words} />}
        </Card>
      )}
    </div>
  );
}

export const WomenCalls = () => <CaseList title="Help calls" sub="Savings groups and their loans, health, small business and legal rights. Every problem gets an answer in 7 days. Women with the same problem share one record." closed={false} />;
export const WomenPrivate = () => <CaseList title="Private help" sub="Violence at home, harassment, dowry and online abuse. Call back the same day, after 2 days and after 1 month. This list shows only the number." closed />;
