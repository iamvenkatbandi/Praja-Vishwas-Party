import { useState, type ReactNode } from "react";
import { FileClock, LifeBuoy, ShieldAlert, Store } from "lucide-react";
import Link from "@/components/Link";
import { setTradersElection } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { lossTimes, reminderKinds, traderTypes, typesIn, type TraderList } from "@/lib/traders";
import { monthName, wingOpen } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { StatusFilter } from "./deskParts";
import { ActForm, DayPill, Pill, useNow } from "./legalParts";
import { listLink, placeOf } from "./wingParts";
import { PassedNote } from "./wingPassParts";
import { NewTraderCall, TITLE, TRADERS, TraderRowItem, TradersHead, TradersNotOn, stateNames, type TraderRow } from "./tradersParts";
import { Card, StatCard, cx, input } from "./ui";

type Desk = ViewData<"admin.tradersdesk">;

function ActionRow({ c, today }: { c: TraderRow; today: string }) {
  return (
    <li>
      <Link href={`${TRADERS}/problems/${c.id}`} className={listLink}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{c.caseNo} · {c.title}</span>
          <span className="block text-[13px] text-muted">{[traderTypes[c.type], placeOf(c), c.people > 1 && `${c.people} businesses`, c.holder].filter(Boolean).join(" · ")}</span>
          {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
        </span>
        {c.waits ? <Pill tone={c.waits.late ? "red" : "gold"}>{c.type === "fraud" && c.step! < 2 ? "Now" : c.waits.late ? "Late" : c.step !== null && c.step < 2 ? "Today" : "Waiting"}</Pill> : c.nextDate && <DayPill day={c.nextDate} today={today} />}
      </Link>
    </li>
  );
}

function FiveNumbers({ n, month }: { n: Desk["five"]; month: string }) {
  const list = [[n.active, "Active villages, wards and market groups"], [n.meetings, "Meetings held"], [n.papers, "Licence, tax and loan files helped"], [n.cases, "Other cases closed"], [n.people ? `${n.women} of ${n.people}` : "None yet", "Posts held by women in the local teams"]];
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
      <p className="text-sm">Stops taking names for loans and schemes, and a free help day then needs a yes from the Legal Wing. Help with fraud, losses and notices goes on. In the 2024 election the Election Commission told parties to <a href="https://pib.gov.in/PressReleasePage.aspx?PRID=2019444" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">stop registering people for benefits</a>. A lawyer must confirm what else has to stop.</p>
      <ul className="mt-3 divide-y divide-line">
        {list.map((x) => (
          <li key={x.state} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <span className="w-32 font-semibold">{states[x.state].en}</span><Pill tone={x.election ? "red" : "grey"}>{x.election ? "On" : "Off"}</Pill>
            <ActForm run={setTradersElection} hidden={{ state: x.state, on: x.election ? "no" : "yes" }} button={x.election ? "Switch off" : "Switch on"} tone="secondary" className="flex items-center gap-2" ask={x.election ? "Is the election over? Names will be taken again." : "Stop taking names for loans and schemes in this state?"} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** What needs action now. Coordinators see only the numbers of their area. */
export function TradersToday() {
  const now = useNow("admin.tradersdesk");
  const d = useView("admin.tradersdesk");
  const today = dayIST(now);
  const n = d.numbers;
  // Money that can still be stopped comes before everything else, then a shop that nobody visited yet.
  const first = (c: TraderRow) => (c.waits && c.step !== null && c.step < 2 ? (c.type === "fraud" ? 2 : 1) : 0);
  const waiting = d.cases.filter((c) => c.waits).sort((a, b) => first(b) - first(a) || Number(b.waits!.late) - Number(a.waits!.late) || a.createdAt.localeCompare(b.createdAt));
  const coming = d.cases.filter((c) => wingOpen(c) && !c.waits && c.nextDate && daysTo(c.nextDate, today) <= 7).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const elections = d.states.filter((x) => x.election).map((x) => x.state);
  const some = d.days.length + d.meetings.length + d.reminders.length + d.orders.length + coming.length + d.redGroups + d.redTeams + Number(!!d.report);
  const line = (key: string, href: string, title: string, sub: string, end: ReactNode) => (
    <li key={key}>
      <Link href={`${TRADERS}/${href}`} className={listLink}>
        <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{title}</span>{sub && <span className="block text-[13px] text-muted">{sub}</span>}</span>
        {end}
      </Link>
    </li>
  );
  const when = (day: string) => (day < today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={day} today={today} />);
  return (
    <div className="pb-8">
      <TradersHead title={TITLE} sub="For every shop, street vendor, hotel, workshop and small factory, member or not. The wing never takes money from a shop." actions={d.canAdd && <NewTraderCall />} />
      {!d.on ? <TradersNotOn /> : (
        <div className="space-y-6">
          {elections.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Election time is on in {stateNames(elections)}.</b> No names are taken for loans and schemes. Help with fraud, losses and notices goes on.</p>}
          {d.money > 0 && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>{d.money === 1 ? "1 complaint says" : `${d.money} complaints say`} that somebody took money in the party&rsquo;s name.</b> Only you can see this. <Link href={`${TRADERS}/money`} className="font-semibold underline">Open</Link></p>}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Fraud reported today" value={n.fraud} icon={<ShieldAlert className="size-4" />} tone={n.fraud ? "dark" : "default"} />
            <StatCard label="Problems waiting for an answer" value={n.waiting} icon={<LifeBuoy className="size-4" />} />
            <StatCard label="Papers due this month" value={n.papers} icon={<FileClock className="size-4" />} />
            <StatCard label="Active market groups" value={n.groups} hint="did something this month or last month" icon={<Store className="size-4" />} />
          </div>
          {d.numbersOnly ? <p className="text-sm text-muted">These are the numbers for your area. Only the Traders&rsquo; Wing can open the records.</p> : (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title={`Needs action now${waiting.length ? ` (${waiting.length})` : ""}`}>
                {waiting.length ? <ul className="divide-y divide-line">{waiting.slice(0, 12).map((c) => <ActionRow key={c.id} c={c} today={today} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
                {waiting.length > 12 && <p className="mt-3 text-[13px] text-muted">{waiting.length - 12} more in the tabs Help calls, Loss and fraud, and Papers and loans.</p>}
              </Card>
              <Card title="Coming up">
                {some ? (
                  <ul className="divide-y divide-line">
                    {d.days.map((x) => line(x.id, "papers", `Free help day, ${x.spot}`, `${x.district} · ${x.expert ? "an accountant comes" : "no accountant yet"}`, when(x.day)))}
                    {d.reminders.map((x) => line(x.id, "papers", `${reminderKinds[x.kind]} is due`, `${x.shops} shop${x.shops === 1 ? "" : "s"}, ${x.spot} · ${x.district}`, <><Pill tone="gold">Remind</Pill><DayPill day={x.due} today={today} /></>))}
                    {d.meetings.map((x) => line(x.id, "groups", `Meeting, ${x.name}`, [x.district, x.meets].filter(Boolean).join(" · "), when(x.next)))}
                    {d.orders.map((x) => line(x.id, "groups", `Joint order: ${x.item}`, `${x.group} · ${x.prices === 1 ? "1 price" : `${x.prices || "no"} prices`} so far, each shop pays itself`, <Pill tone={x.ready ? "teal" : "gold"}>{x.ready ? "Compare" : "Not ready"}</Pill>))}
                    {coming.map((c) => <ActionRow key={c.id} c={c} today={today} />)}
                    {d.redGroups > 0 && line("red-groups", "groups", `${d.redGroups} market group${d.redGroups === 1 ? "" : "s"} in red`, "", <Pill tone="red">Choose a new leader</Pill>)}
                    {d.redTeams > 0 && line("red-teams", "teams", `${d.redTeams} team${d.redTeams === 1 ? "" : "s"} in red`, "", <Pill tone="red">Choose a new leader</Pill>)}
                    {d.report && line("report", `report?month=${d.report}`, `Monthly report for ${monthName(d.report)}`, "", <Pill tone="teal">Ready to share</Pill>)}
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

/** One of the three lists of problems, with what else its tab shows below it. */
export function CaseList({ title, sub, kind, children }: { title: string; sub: string; kind: TraderList; children?: ReactNode }) {
  const now = useNow("admin.tradersdesk");
  const d = useView("admin.tradersdesk");
  const [show, setShow] = useState<Show | "">("open");
  const [pick, setPick] = useState("");
  const [step, setStep] = useState("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const all = d.cases.filter((c) => c.list === kind);
  const fits = (c: TraderRow, k: Show | "") => !k || (k === "closed" ? !wingOpen(c) : wingOpen(c) && (k === "open" || !!c.waits?.late));
  const text = (c: TraderRow) => `${c.caseNo} ${c.ticketNo ?? ""} ${c.title} ${placeOf(c)} ${c.constituency ?? ""} ${c.holder ?? ""}`.toLowerCase();
  const found = all.filter((c) => fits(c, show) && (!pick || c.type === pick) && (!step || String(c.step) === step) && text(c).includes(words));
  return (
    <div className="pb-8">
      <TradersHead title={title} sub={sub} actions={d.canAdd && <NewTraderCall list={kind} />} />
      {!d.on ? <TradersNotOn /> : (
        <div className="space-y-6">
          <Card title={`${kind === "papers" ? "Files" : title} (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(showNames) as Show[]).map((k) => ({ key: k, label: showNames[k], count: all.filter((c) => fits(c, k)).length }))} />}>
            <div className="mb-2 flex flex-wrap gap-2">
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} placeholder="Search by number, words or place" className={cx(input, "w-full sm:w-96")} />
              <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Kind of problem" className={input}><option value="">All kinds</option>{typesIn(kind).map((k) => <option key={k} value={k}>{traderTypes[k]}</option>)}</select>
              {kind === "losses" && <select value={step} onChange={(e) => setStep(e.target.value)} aria-label="Step" className={input}><option value="">All steps</option>{lossTimes.map((k, i) => <option key={k} value={i}>{k}</option>)}</select>}
            </div>
            {found.length ? <ul className="divide-y divide-line">{found.map((c) => <TraderRowItem key={c.id} c={c} today={dayIST(now)} />)}</ul> : <p className="text-sm text-muted">{all.length ? "Nothing found. Try another word or status." : "No records yet."}</p>}
            <PassedNote list={d.passed} words={words} />
          </Card>
          {children}
        </div>
      )}
    </div>
  );
}

export const TradersCalls = () => <CaseList title="Help calls" sub="Late payments, vendors told to move, power and unfair rules. Every problem gets an answer in 7 days. Businesses with the same problem share one record." kind="calls" />;
export const TradersLosses = () => <CaseList title="Loss and fraud" sub="Money lost online: 1930 and the bank, at once. Fire, flood or theft: visit the shop the same day. One named person stays with the owner until it is settled." kind="losses" />;
