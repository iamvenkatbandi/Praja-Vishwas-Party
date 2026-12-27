import { useState } from "react";
import { CloudRain, IndianRupee, LifeBuoy, Lock, Users } from "lucide-react";
import Link from "@/components/Link";
import { setFarmElection } from "@/actions";
import { useView } from "@/lib/api";
import { farmTypes, helpTypes, insuredKinds, nextClock, type FarmType } from "@/lib/farmers";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { FARMERS, FarmRowItem, FarmersHead, FarmersNotOn, NewCall, placeOf, type FarmRow } from "./farmersParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.farmersdesk">;
const link = "-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40";
const share = (n: number, of: number) => (of ? `${n} of ${of}` : "None yet");

/** The time left for the next step of a damaged field. */
export function HoursLeft({ c, now }: { c: Parameters<typeof nextClock>[0]; now: number }) {
  const k = nextClock(c);
  if (!k) return null;
  const what = k.key === "visited" ? "Visit" : "Report";
  if (!k.due) return <Pill tone="gold">Write the time of the damage</Pill>;
  const h = (Date.parse(k.due) - now) / 3600e3;
  const n = Math.abs(h) < 1 ? "under 1 h" : Math.abs(h) < 72 ? `${Math.floor(Math.abs(h))} h` : `${Math.floor(Math.abs(h) / 24)} days`;
  return <Pill tone={h < 12 ? "red" : "gold"}>{h < 0 ? `${what} late by ${n}` : `${what} in ${n}`}</Pill>;
}

function ActionRow({ c, now, today }: { c: FarmRow; now: number; today: string }) {
  return (
    <li>
      <Link href={`${FARMERS}/problems/${c.id}`} className={link}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.title}</span>
          <span className="block text-[13px] text-muted">{[placeOf(c), c.damage && insuredKinds[c.damage.insured], c.holder].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.urgent ? <HoursLeft c={c} now={now} /> : c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.waits.late ? "Late" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: NonNullable<Desk["five"]>; month: string }) {
  const list = [
    [share(n.answered, n.answeredOf), "Problems answered in 7 days"], [share(n.visited, n.visitedOf), "Damaged fields reached in 24 hours"], [n.tenants, "Tenants helped to get proof"],
    [n.payments, "Late payments released"], [n.villages, "Villages with an active leader"],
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
  if (!d.elections.some((e) => e.canSet)) return null;
  return (
    <Card title="Election time">
      <p className="text-sm">While it is on, no names are taken for bank loans and tenant papers in that state. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must confirm what else has to stop.</p>
      <ul className="mt-3 divide-y divide-line">
        {d.elections.filter((e) => e.canSet).map((e) => (
          <li key={e.state} className="flex flex-wrap items-center gap-3 py-3">
            <span className="flex-1 text-sm font-semibold">{states[e.state].en}</span>
            <Pill tone={e.on ? "red" : "grey"}>{e.on ? "On" : "Off"}</Pill>
            <ActForm run={setFarmElection} hidden={{ state: e.state, on: e.on ? "no" : "yes" }} button={e.on ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={e.on ? "Is the election over? Names will be taken again." : "Stop taking names for loans and tenant papers in this state?"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function FarmersToday() {
  const now = useNow("admin.farmersdesk");
  const d = useView("admin.farmersdesk");
  const { me: u } = useView("admin.panel");
  const today = dayIST(now);
  const n = d.numbers;
  const due = (c: FarmRow) => nextClock(c)?.due ?? "9";
  const waiting = d.cases.filter((c) => wingOpen(c) && (c.urgent || c.waits)).sort((a, b) => Number(b.urgent) - Number(a.urgent) || due(a).localeCompare(due(b)) || Number(b.waits?.late ?? 0) - Number(a.waits?.late ?? 0) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !waiting.includes(c) && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const privateOpen = d.privateNos.filter((p) => p.open).length;
  const familyOnly = u.role === "farmers_family";
  const list = d.meetings.length + d.centres.length + coming.length + d.quiet + Number(!!d.report);
  return (
    <div className="pb-8">
      <FarmersHead title="Farmers Wing" sub="For land owners, tenant farmers and farm workers. Everyone is helped, not only members." actions={d.canAdd && <NewCall type={familyOnly ? "family" : undefined} />} />
      {!d.on ? <FarmersNotOn /> : (
        <div className="space-y-6">
          {d.elections.filter((e) => e.on).map((e) => <p key={e.state} className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {states[e.state].en}.</b> No names are taken for bank loans and tenant papers.</p>)}
          {familyOnly ? <StatCard label="Families to support" value={n.family} icon={<Lock className="size-4" />} tone={n.family ? "dark" : "default"} /> : (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatCard label="Crop damage open" value={n.damage} icon={<CloudRain className="size-4" />} tone={n.damage ? "dark" : "default"} />
              <StatCard label="Waiting for an answer" value={n.waiting} hint="help calls" icon={<LifeBuoy className="size-4" />} />
              <StatCard label="Late crop payments" value={n.payments} icon={<IndianRupee className="size-4" />} />
              <StatCard label="Villages met" value={n.villages} hint={monthName(d.month)} icon={<Users className="size-4" />} />
            </div>
          )}
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. Only the Farmers Wing can open the records, because they are private.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} now={now} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                {waiting.length > 12 && !familyOnly && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in <Link href={`${FARMERS}/calls`} className="font-semibold text-teal-700 underline">Help calls</Link> and <Link href={`${FARMERS}/damage`} className="font-semibold text-teal-700 underline">Crop damage</Link>.</p>}
                {privateOpen > 0 && <p className="mt-3 flex items-center gap-2 text-[13px] text-muted"><Lock className="size-3.5" /> {privateOpen} family support record{privateOpen === 1 ? "" : "s"} open. Only the Family Support Team and the Wing President can read {privateOpen === 1 ? "it" : "them"}.</p>}
              </Card>
              <Card title="Coming up">
                {list ? (
                  <ul className="divide-y divide-line">
                    {d.meetings.map((m) => <li key={m.id}><Link href={`${FARMERS}/meetings`} className={link}><span className="min-w-0 flex-1"><span className="block font-semibold text-ink">Village farmers&rsquo; meeting</span><span className="block text-[13px] text-muted">{[fmtDay(m.day), m.time, placeOf(m)].filter(Boolean).join(" · ")}</span></span><DayPill day={m.day} today={today} /></Link></li>)}
                    {d.centres.map((c) => <li key={c.id}><Link href={`${FARMERS}/centres`} className={link}><span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{c.name}</span><span className={cx("block text-[13px]", c.trouble.length ? "font-medium text-red-800" : "text-muted")}>{c.trouble.length ? `Last visit: ${c.trouble.join(", ")}` : `Buying centre visit · ${c.crop} · ${c.district}`}</span></span>{c.nextVisit ? <DayPill day={c.nextVisit} today={today} /> : <Pill tone="gold">Set a visit</Pill>}</Link></li>)}
                    {coming.map((c) => <ActionRow key={c.id} c={c} now={now} today={today} />)}
                    {d.quiet > 0 && <li><Link href={`${FARMERS}/teams`} className={link}><span className="min-w-0 flex-1 font-semibold text-ink">{d.quiet} local leader{d.quiet === 1 ? "" : "s"} quiet for a month</span><Pill tone="gold">Call them</Pill></Link></li>}
                    {d.report && <li><Link href={`${FARMERS}/report?month=${d.report}`} className={link}><span className="min-w-0 flex-1 font-semibold text-ink">Monthly report for {monthName(d.report)}</span><Pill tone="teal">Ready to share</Pill></Link></li>}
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

function CaseList({ title, sub, types, add }: { title: string; sub: string; types: readonly FarmType[]; add?: string }) {
  const now = useNow("admin.farmersdesk");
  const d = useView("admin.farmersdesk");
  const [show, setShow] = useState<Show | "">("open");
  const [type, setType] = useState<FarmType | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const all = d.cases.filter((c) => types.includes(c.type));
  const fits = (c: FarmRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : wingOpen(c) && (k === "open" || !!c.waits?.late));
  const found = all.filter((c) => fits(c, show) && (!type || c.type === type) && `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`.toLowerCase().includes(words));
  const fields = types.length === 1 && types[0] === "damage";
  return (
    <div className="pb-8">
      <FarmersHead title={title} sub={sub} actions={d.canAdd && <NewCall type={add} />} />
      {!d.on ? <FarmersNotOn /> : (
        <Card title={`${title} (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} placeholder="Search by number, words or place" className={cx(input, "w-full sm:w-96")} />
            {types.length > 1 && (
              <select value={type} onChange={(e) => setType(e.target.value as FarmType | "")} aria-label="Kind of problem" className={input}>
                <option value="">All problems</option>
                {types.map((k) => <option key={k} value={k}>{farmTypes[k]}</option>)}
              </select>
            )}
          </div>
          {found.length ? <ul className="divide-y divide-line">{found.map((c) => fields ? <DamageRow key={c.id} c={c} now={now} /> : <FarmRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{all.length ? "Nothing found. Try another word or status." : "No records yet."}</p>}
        </Card>
      )}
    </div>
  );
}

function DamageRow({ c, now }: { c: FarmRow; now: number }) {
  const x = c.damage;
  return (
    <li>
      <Link href={`${FARMERS}/problems/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
        <span className="w-20 text-sm text-muted">{c.caseNo}</span>
        <span className="min-w-52 flex-1 font-semibold text-ink">
          {c.title}
          <span className="block text-[13px] font-normal text-muted">{[x?.crop, x?.acres && `${x.acres} acre${x.acres === 1 ? "" : "s"}`, x?.cause, placeOf(c), c.holder].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {x && <Pill tone={x.insured === "yes" ? "teal" : x.insured === "ask" ? "gold" : "grey"}>{insuredKinds[x.insured]}</Pill>}
        {wingOpen(c) ? (nextClock(c) ? <HoursLeft c={c} now={now} /> : <Pill tone="teal">{c.answered ? "Answer to tell" : x?.surveyAt ? "Waiting for the answer" : "Waiting for the survey"}</Pill>) : <Pill tone="grey">Closed</Pill>}
      </Link>
    </li>
  );
}

export const FarmersCalls = () => <CaseList title="Help calls" sub="Seeds, water, power, prices, payments, loans, tenant proof and wages. Every problem gets an answer in 7 days." types={helpTypes} />;
export const FarmersDamage = () => <CaseList title="Crop damage" sub="One record for each damaged field. Reach the field in 24 hours. An insured farmer reports the loss in 72 hours." types={["damage"]} add="damage" />;
export const FarmersFamily = () => <CaseList title="Family support" sub="Closed records of families in deep trouble. Only the Family Support Team and the Wing President can open them." types={["family"]} add="family" />;

