import { useState } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { addOrderPrice, deleteJointOrder, deleteTradersTeam, didTradersTeam, endJointOrder, removeOrderPrice, saveJointOrder, saveTradersTeam, undoTradersTeam } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { GROUP_MAX, GROUP_MIN, PRICES_MIN, groupKinds, isGroup, placeTeamKinds, tradersTeamKinds, tradersTeamName, type TradersNumbers, type TradersTeamKind } from "@/lib/traders";
import { monthName, teamColours, type TeamColour } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill, Pill } from "./legalParts";
import { CopyText, PrintButton } from "./reportParts";
import { Add, Cancel, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { TRADERS, TradersHead, TradersNotOn } from "./tradersParts";
import { Card, StatCard, btn, cx, input, secondary } from "./ui";

/* The market groups, the village and ward teams with their colours, and the month in numbers. */

type Teams = ViewData<"admin.tradersteams">;
type Team = Teams["teams"][number];
type Order = Team["orders"][number];
const inline = "flex flex-wrap items-center gap-2";
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const colourTone = { green: "teal", yellow: "gold", red: "red" } as const;

function TeamForm({ t, d, group, done }: { t?: Partial<Team>; d: Teams; group: boolean; done: () => void }) {
  const kinds: Record<string, string> = group ? groupKinds : placeTeamKinds;
  const [kind, setKind] = useState<TradersTeamKind>(t?.kind ?? (group ? "street" : "village"));
  const village = kind === "village";
  return (
    <ActForm run={saveTradersTeam} hidden={t?.id ? { id: t.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Kind"><select name="kind" value={kind} onChange={(e) => setKind(e.target.value as TradersTeamKind)} className={wide}>{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {!village && <Field label={group ? "Name of the group, with the town" : "Town and ward"}><input name="name" required maxLength={80} defaultValue={t?.name} placeholder={group ? "Main bazaar street, Tenali" : "Tenali, ward 5"} className={wide} /></Field>}
      </div>
      <PlaceFields key={kind} p={t} constituencies={d.constituencies} mandal={village ? "needed" : "none"} village={village ? "needed" : "none"} />
      <div className="grid gap-3 md:grid-cols-4">
        <Field label="Leader's name"><input name="leader" required maxLength={100} defaultValue={t?.leader} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={t?.mobile} autoComplete="off" className={wide} /></Field>
        <Field label={group ? "Businesses in the group" : "People, with the leader"}><input name="people" type="number" inputMode="numeric" required min={1} max={999} defaultValue={t?.people ?? 1} className={wide} /></Field>
        <Field label={group ? "Run by a woman" : "Women among them"}><input name="women" type="number" inputMode="numeric" min={0} max={999} defaultValue={t?.women ?? 0} className={wide} /></Field>
      </div>
      {group && (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Fixed day of the meeting" hint="30 minutes, before the shops open"><input name="meets" maxLength={60} defaultValue={t?.meets} placeholder="First Monday, 8 am" className={wide} /></Field>
          <Field label="Next meeting"><input name="next" type="date" min={d.today} defaultValue={t?.next && t.next >= d.today ? t.next : undefined} className={wide} /></Field>
        </div>
      )}
      <label className={check}><input type="checkbox" name="agreed" required className={box} />The leader is 18 or older, is not serving government staff, and agrees that we keep the name and number.</label>
    </ActForm>
  );
}

function OrderForm({ o, t, done }: { o?: Order; t: Team; done: () => void }) {
  return (
    <ActForm run={saveJointOrder} hidden={{ team: t.id, ...(o && { id: o.id }) }} button="Save" keep onDone={done} className="space-y-3" extra={<Cancel go={done} />}>
      <div className="grid gap-3 sm:grid-cols-[1fr_120px_180px]">
        <Field label="What the shops need"><input name="item" required minLength={3} maxLength={120} defaultValue={o?.item} placeholder="Rice bags, 25 kg" className={wide} /></Field>
        <Field label="How many shops"><input name="shops" type="number" inputMode="numeric" required min={2} max={999} defaultValue={o?.shops} className={wide} /></Field>
        <Field label="Ask prices until"><input name="by" type="date" defaultValue={o?.by} className={wide} /></Field>
      </div>
      <label className={check}><input type="checkbox" name="legalOk" defaultChecked={!!o?.legalOk} className={box} />The Legal Wing checked this plan and said yes.</label>
    </ActForm>
  );
}

/** One thing the shops buy together: the prices side by side. The party never touches the money. */
function OrderItem({ o, t }: { o: Order; t: Team }) {
  const [mode, setMode] = useState<"" | "edit" | "price" | "order">("");
  const close = () => setMode("");
  const asking = o.status === "asking";
  const chosen = o.prices.find((p) => p.id === o.chosen);
  // Prices for another amount cannot be compared, so the lowest is only marked when all are for the same.
  const same = new Set(o.prices.map((p) => p.per.toLowerCase())).size === 1;
  const low = same && o.prices.length > 1 ? Math.min(...o.prices.map((p) => p.price)) : undefined;
  if (mode === "edit") return <li className="py-3"><OrderForm o={o} t={t} done={close} /></li>;
  return (
    <li className="py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-52 flex-1"><b>{o.item}</b> <span className="text-muted">· {o.shops} shops{asking && o.by ? ` · prices until ${fmtDay(o.by)}` : ""}</span></p>
        <Pill tone={asking ? (o.needs ? "gold" : "teal") : o.status === "ordered" ? "teal" : "grey"}>{asking ? (o.needs ? `Needs ${o.needs}` : "Compare and order") : o.status === "ordered" ? `Ordered${chosen ? ` from ${chosen.supplier}` : ""}` : "Not done"}</Pill>
      </div>
      {o.prices.length > 0 && (
        <ul className="mt-2 max-w-xl">
          {[...o.prices].sort((a, b) => a.price - b.price).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 border-l-2 border-teal-100 py-1 pl-3">
              <span className="min-w-40 flex-1">{p.supplier}</span><span className="tabular-nums"><b>{rupees(p.price)}</b> for {p.per}</span>
              {p.price === low && <Pill tone="teal">Lowest</Pill>}
              {asking && <ActForm run={removeOrderPrice} hidden={{ id: o.id, price: p.id }} button="Remove" tone="link" className={inline} />}
            </li>
          ))}
        </ul>
      )}
      {mode === "" && (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {asking && <button type="button" onClick={() => setMode("price")} className={textLink}>Write a price</button>}
          {asking && !o.needs && <button type="button" onClick={() => setMode("order")} className={textLink}>The shops ordered</button>}
          {asking && <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>}
          {asking && <ActForm run={endJointOrder} hidden={{ id: o.id, stop: "yes" }} button="Stop" tone="link" ask="Do the shops not want to go on with this order?" className={inline} />}
          <ActForm run={deleteJointOrder} hidden={{ id: o.id }} button="Delete" tone="link" ask={`Delete “${o.item}” with its prices?`} className={inline} />
        </div>
      )}
      {mode === "price" && (
        <ActForm run={addOrderPrice} hidden={{ id: o.id }} button="Save" keep onDone={close} className="mt-3 space-y-3" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Supplier"><input name="supplier" required maxLength={100} autoComplete="off" className={wide} /></Field>
            <Field label="Price in rupees"><input name="price" inputMode="decimal" required maxLength={12} className={wide} /></Field>
            <Field label="For what" hint="The same for every supplier"><input name="per" required maxLength={40} defaultValue={o.prices[0]?.per} placeholder="1 bag" className={wide} /></Field>
          </div>
        </ActForm>
      )}
      {mode === "order" && (
        <ActForm run={endJointOrder} hidden={{ id: o.id }} button="Save" keep onDone={close} className="mt-3 space-y-3" extra={<Cancel go={close} />}>
          <Field label="From which supplier?"><select name="chosen" required defaultValue="" className={cx(wide, "sm:w-1/2")}><option value="" disabled>Choose</option>{o.prices.map((p) => <option key={p.id} value={p.id}>{p.supplier}, {rupees(p.price)} for {p.per}</option>)}</select></Field>
          <label className={check}><input type="checkbox" name="own" required className={box} />Each shop orders in its own name, pays the supplier itself, and sets its own selling price.</label>
        </ActForm>
      )}
    </li>
  );
}

function Orders({ t }: { t: Team }) {
  const [adding, setAdding] = useState(false);
  const open = t.orders.some((o) => o.status === "asking");
  return (
    <details className="mt-3 text-sm" open={open || undefined}>
      <summary className={cx("cursor-pointer", textLink)}>Buying together{t.orders.length > 0 && ` (${t.orders.length})`}</summary>
      <div className="mt-2 rounded-lg border border-line px-4 py-3">
        <p className="text-[13px] text-muted">Ask {PRICES_MIN} or more suppliers for a price. Each shop orders and pays by itself, and sets its own selling price. The wing never touches the money.</p>
        {t.orders.length > 0 && <ul className="divide-y divide-line">{t.orders.map((o) => <OrderItem key={o.id} o={o} t={t} />)}</ul>}
        {adding ? <div className="mt-3"><OrderForm t={t} done={() => setAdding(false)} /></div> : <button type="button" onClick={() => setAdding(true)} className={cx("mt-2", textLink)}>Add something to buy together</button>}
      </div>
    </details>
  );
}

function TeamItem({ t, d }: { t: Team; d: Teams }) {
  const [mode, setMode] = useState<"" | "edit" | "did">("");
  const [met, setMet] = useState("yes");
  const group = isGroup(t);
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><TeamForm t={t} d={d} group={group} done={close} /></li>;
  const last = t.acts[0];
  const name = tradersTeamName(t);
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{name} <span className="font-normal text-muted">· {tradersTeamKinds[t.kind]}</span></p>
          <p className="text-[13px] text-muted">{[t.mandal && `${t.mandal} mandal`, t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{[`${t.leader}, ${t.people === 1 ? (group ? "1 business" : "alone") : `${t.people} ${group ? "businesses" : "people"}`}`, t.women > 0 && (group ? `${t.women} run by a woman` : `${t.women} ${t.women === 1 ? "woman" : "women"}`), t.meets].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px]">{last ? `${fmtDay(last.day)}: ${last.what}` : "Nothing written yet"}</p>
        </div>
        <CallLink mobile={t.mobile}>{t.mobile}</CallLink>
        {group && t.people < GROUP_MIN && <Pill tone="gold">Needs {GROUP_MIN} businesses</Pill>}
        {group && t.people > GROUP_MAX && <Pill tone="gold">Make it 2 groups</Pill>}
        {t.next && (t.next < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={t.next} today={d.today} />)}
        <Pill tone={colourTone[t.colour]}>{teamColours[t.colour]}{t.missed > 0 && `: missed ${t.missed} month${t.missed === 1 ? "" : "s"}`}</Pill>
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setMode("did")} className={cx(btn, secondary)}>Write a meeting or activity</button>
          <button type="button" onClick={() => setMode("edit")} className={textLink}>{t.colour === "red" ? "Change the leader" : "Change"}</button>
          <ActForm run={deleteTradersTeam} hidden={{ id: t.id }} button="Remove" tone="link" ask={`Remove ${name} from the list${t.orders.length ? ", with its joint orders" : ""}?`} className={inline} />
          {t.acts.length > 0 && (
            <details className="w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>{t.acts.length === 1 ? "1 activity written here" : `${t.acts.length} activities written here`}</summary>
              <ul className="mt-2 space-y-1.5">{t.acts.map((a, i) => <li key={`${a.day}${i}`} className="flex flex-wrap items-center gap-3 border-l-2 border-teal-100 pl-3 text-[13px]"><span><b>{fmtDay(a.day)}</b> · {a.met && "Meeting: "}{a.what}</span><ActForm run={undoTradersTeam} hidden={{ id: t.id, day: a.day, what: a.what }} button="Delete" tone="link" className={inline} /></li>)}</ul>
            </details>
          )}
        </div>
      ) : (
        <ActForm run={didTradersTeam} hidden={{ id: t.id }} button="Save" keep onDone={close} className="mt-4 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-[180px_180px_1fr]">
            <Field label="What it was"><select name="met" value={met} onChange={(e) => setMet(e.target.value)} className={wide}><option value="yes">Monthly meeting</option><option value="no">Another activity</option></select></Field>
            <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
            <Field label={met === "yes" ? "What it was about" : "What was done"} hint="Without names"><input name="what" required minLength={3} maxLength={120} placeholder={met === "yes" ? "Fire check and QR payments" : "Went with 4 vendors to the municipality"} className={wide} /></Field>
          </div>
          {group && met === "yes" && <Field label="Next meeting"><input name="next" type="date" min={d.today} className={cx(wide, "sm:w-[180px]")} /></Field>}
        </ActForm>
      )}
      {group && mode === "" && <Orders t={t} />}
    </li>
  );
}

function TeamsPage({ group, title, sub, add, none }: { group: boolean; title: string; sub: string; add: string; none: string }) {
  const d = useView("admin.tradersteams");
  const [adding, setAdding] = useState<Partial<Team> | null>(null);
  const [show, setShow] = useState<TeamColour | "">("");
  const [kind, setKind] = useState("");
  const all = d.teams.filter((t) => isGroup(t) === group);
  const near = all.filter((t) => !kind || t.kind === kind);
  const list = near.filter((t) => !show || t.colour === show);
  const count = (c: TeamColour) => near.filter((t) => t.colour === c).length;
  const fromMap = d.fromMap.filter((t) => isGroup(t) === group);
  return (
    <div className="pb-8">
      <TradersHead title={title} sub={sub} actions={d.on && !adding && <Add go={() => setAdding({})}>{add}</Add>} />
      {!d.on ? <TradersNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Green" value={count("green")} hint="met or did something useful, or started lately" />
            <StatCard label="Yellow" value={count("yellow")} hint="missed 1 or 2 months: call and help" />
            <StatCard label="Red" value={count("red")} hint="missed 3 months in a row: choose a new leader" />
          </div>
          {adding && <Card title={group ? "New market group" : "New team"}><TeamForm key={adding.leader} t={adding} d={d} group={group} done={() => setAdding(null)} /></Card>}
          <Card title={`${title} (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(teamColours) as TeamColour[]).map((k) => ({ key: k, label: teamColours[k], count: count(k) }))} />}>
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind" className={cx(input, "mb-4")}><option value="">All kinds</option>{Object.entries(group ? groupKinds : placeTeamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((t) => <TeamItem key={t.id} t={t} d={d} />)}</ul> : <p className="text-sm text-muted">{all.length ? "None here." : none}</p>}
          </Card>
          {fromMap.length > 0 && (
            <Card title={`On the team map, not in this list yet (${fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.leader}</p><p className="text-[13px] text-muted">{[tradersTeamName(t), t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p></div>
                    <button type="button" onClick={() => { setAdding(t); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cx(btn, secondary)}>Add with the number</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <p className="text-[13px] text-muted">Leaders have no login: phone them and write down what they did. The colour changes by itself on the first day of a month. The month in which a team starts is not counted.</p>
        </div>
      )}
    </div>
  );
}

export const TradersGroups = () => <TeamsPage group title="Market groups" sub="Shops of one street, or vendors of one place. 10 to 50 in each, and one meeting of 30 minutes a month before the shops open. The group collects no money." add="Add a market group" none="No market groups yet. Start with the busiest street of one town." />;
export const TradersTeams = () => <TeamsPage group={false} title="Teams" sub="The village teams and the ward leaders, each in its colour. A village team meets once a month, for 1 hour after the shops close." add="Add a team" none="No teams yet. Add the first village or ward." />;

/* ---------- monthly report ---------- */

const share = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: TradersNumbers) => [
  ["Active villages, wards and market groups", n.active],
  ["Meetings held", n.meetings],
  ["Licence, tax and loan files helped", n.papers],
  ["Other cases closed", n.cases],
  ["Posts held by women in the local teams", share(n.women, n.people)],
] as const;

export function TradersReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.tradersreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["New calls, papers and loans", d.total.calls], ["Answered in 7 days", share(d.total.answered, d.total.answeredOf)], ["New losses and frauds", d.total.losses], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number | string][];
  const text = [
    `Traders' Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <TradersHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <TradersNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Active", "Meetings", "Files helped", "Cases closed", "Women", "New calls", "New losses"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td><td className={th}>{x.losses}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. A file counts in the month in which it was closed, and those of a help day in the month of that day. The women are as they are today, also for an older month. <Link href={`${TRADERS}/groups`} className="font-semibold text-teal-700 underline print:hidden">See the market groups</Link></p>
        </div>
      )}
    </div>
  );
}
