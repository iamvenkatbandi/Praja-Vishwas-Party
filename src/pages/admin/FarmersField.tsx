import { useState } from "react";
import { useSearchParams } from "react-router";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { addCentreVisit, deleteFarmMeeting, deleteFarmTeam, endFarmCentre, endFarmMeeting, saveFarmCentre, saveFarmMeeting, saveFarmTeam, spokeFarmTeam } from "@/actions";
import { useView } from "@/lib/api";
import { centreOpen, centrePay, centreTrouble, centreWeigh, type FarmNumbers } from "@/lib/farmers";
import { dayIST, daysTo } from "@/lib/legal";
import { states } from "@/lib/places";
import { monthName } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { FARMERS, FarmersHead, FarmersNotOn, PlaceFields, placeOf, wide } from "./farmersParts";
import { ActForm, CallLink, DayPill, Pill } from "./legalParts";
import { CopyText, PrintButton } from "./reportParts";
import { Card, StatCard, btn, cx, primary, secondary } from "./ui";

/* The Farmers' Wing in the field: buying centres, village meetings and local leaders, and the month in numbers. */

const textLink = "text-[13px] font-semibold text-teal-700 underline";
const Cancel = ({ go }: { go: () => void }) => <button type="button" onClick={go} className={cx(btn, secondary)}>Cancel</button>;
const Add = ({ go, children }: { go: () => void; children: string }) => <button type="button" onClick={go} className={cx(btn, primary)}><Plus className="size-4" /> {children}</button>;
const Options = ({ list }: { list: Record<string, string> }) => <><option value="" disabled>Choose</option>{Object.entries(list).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>;

/* ---------- buying centres ---------- */

type Centres = ViewData<"admin.farmercentres">;
type Centre = Centres["centres"][number];

function CentreForm({ c, d, done }: { c?: Centre; d: Centres; done: () => void }) {
  return (
    <ActForm run={saveFarmCentre} hidden={c ? { id: c.id } : {}} button="Save" keep onDone={done} extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Name of the centre"><input name="name" required maxLength={120} defaultValue={c?.name} className={wide} /></Field>
        <Field label="Crop"><input name="crop" required maxLength={60} defaultValue={c?.crop} placeholder="Paddy" className={wide} /></Field>
        <Field label="Next visit"><input name="nextVisit" type="date" min={d.today} defaultValue={c?.nextVisit && c.nextVisit >= d.today ? c.nextVisit : ""} className={wide} /></Field>
      </div>
      <PlaceFields p={c} constituencies={d.constituencies} />
    </ActForm>
  );
}

function CentreItem({ c, d }: { c: Centre; d: Centres }) {
  const [mode, setMode] = useState<"" | "visit" | "edit">("");
  const last = c.visits[0];
  const trouble = centreTrouble(last);
  const close = () => setMode("");
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{c.name}</p>
          <p className="text-[13px] text-muted">{c.crop} · {placeOf(c)}</p>
          {last && <p className={cx("text-[13px]", trouble.length ? "font-medium text-red-800" : "text-muted")}>{fmtDay(last.day)}: {[centreOpen[last.open], centreWeigh[last.weigh], centrePay[last.pay]].join(", ")}{last.note && `. ${last.note}`}</p>}
        </div>
        {c.endedAt ? <Pill tone="grey">Season over</Pill> : c.nextVisit ? <DayPill day={c.nextVisit} today={d.today} /> : <Pill tone="gold">No visit set</Pill>}
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {!c.endedAt && <button type="button" onClick={() => setMode("visit")} className={cx(btn, secondary)}>Write a visit</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
          <ActForm run={endFarmCentre} hidden={{ id: c.id }} button={c.endedAt ? "New season" : "Season is over"} tone="link" className="flex flex-wrap items-center gap-2" />
          {c.visits.length > 1 && (
            <details className="w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>All {c.visits.length} visits</summary>
              <ul className="mt-2 space-y-1.5">{c.visits.map((v) => <li key={v.id} className="border-l-2 border-teal-100 pl-3 text-[13px]"><b>{fmtDay(v.day)}</b> · {v.by} · {[centreOpen[v.open], centreWeigh[v.weigh], centrePay[v.pay]].join(", ")}{v.note && `. ${v.note}`}</li>)}</ul>
            </details>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-lg border border-line p-4">
          {mode === "edit" ? <CentreForm c={c} d={d} done={close} /> : (
            <ActForm run={addCentreVisit} hidden={{ id: c.id }} button="Save the visit" keep onDone={close} extra={<Cancel go={close} />}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
                <Field label="Is it open?"><select name="open" required defaultValue="" className={wide}><Options list={centreOpen} /></select></Field>
                <Field label="Is the weighing fair?"><select name="weigh" required defaultValue="" className={wide}><Options list={centreWeigh} /></select></Field>
                <Field label="Are payments late?"><select name="pay" required defaultValue="" className={wide}><Options list={centrePay} /></select></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                <Field label="What you saw" hint="Without farmers' names. For one farmer's problem, write a help call"><input name="note" maxLength={500} className={wide} /></Field>
                <Field label="Next visit" hint="If there is one"><input name="nextVisit" type="date" min={d.today} className={wide} /></Field>
              </div>
            </ActForm>
          )}
        </div>
      )}
    </li>
  );
}

export function FarmersCentres() {
  const d = useView("admin.farmercentres");
  const [adding, setAdding] = useState(false);
  return (
    <div className="pb-8">
      <FarmersHead title="Buying centres" sub="Harvest visits: is it open, is the weighing fair, are payments late?" actions={d.on && !adding && <Add go={() => setAdding(true)}>Add a centre</Add>} />
      {!d.on ? <FarmersNotOn /> : (
        <div className="space-y-6">
          {adding && <Card title="New buying centre"><CentreForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title={`Buying centres (${d.centres.length})`}>{d.centres.length ? <ul className="-my-4 divide-y divide-line">{d.centres.map((c) => <CentreItem key={c.id} c={c} d={d} />)}</ul> : <p className="text-sm text-muted">No centres yet. Add the ones your team will visit this harvest.</p>}</Card>
        </div>
      )}
    </div>
  );
}

/* ---------- village meetings ---------- */

type Meetings = ViewData<"admin.farmermeetings">;
type Meeting = Meetings["meetings"][number];
type MeetingShow = "coming" | "write" | "held" | "missed";

function MeetingForm({ m, d, done }: { m?: Meeting; d: Meetings; done: () => void }) {
  return (
    <ActForm run={saveFarmMeeting} hidden={m ? { id: m.id } : {}} button="Save" keep onDone={done} extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Date"><input name="day" type="date" required defaultValue={m?.day} className={wide} /></Field>
        <Field label="Time"><input name="time" type="time" defaultValue={m?.time} className={wide} /></Field>
        <Field label="Where in the village"><input name="spot" maxLength={120} defaultValue={m?.spot} placeholder="Near the temple" className={wide} /></Field>
      </div>
      <PlaceFields p={m} constituencies={d.constituencies} village="needed" />
    </ActForm>
  );
}

function MeetingItem({ m, d }: { m: Meeting; d: Meetings }) {
  const [mode, setMode] = useState<"" | "end" | "edit">("");
  const [held, setHeld] = useState("yes");
  const past = m.day <= d.today;
  const close = () => setMode("");
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{placeOf(m)}</p>
          <p className="text-[13px] text-muted">{[fmtDay(m.day), m.time, m.spot].filter(Boolean).join(" · ")}</p>
          {m.status === "held" && <p className="text-[13px]">{m.came} came{m.women !== undefined && `, ${m.women} of them women`}</p>}
          {m.problems && <p className="mt-1 whitespace-pre-line text-sm">{m.problems}</p>}
        </div>
        {m.status === "held" ? <Pill tone="teal">Held</Pill> : m.status === "missed" ? <Pill tone="grey">Not held</Pill> : m.day < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={m.day} today={d.today} />}
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {past && <button type="button" onClick={() => { setHeld(m.status === "missed" ? "no" : "yes"); setMode("end"); }} className={cx(btn, secondary)}>{m.status === "planned" ? "Write what happened" : "Correct what happened"}</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change the date or place</button>
          <ActForm run={deleteFarmMeeting} hidden={{ id: m.id }} button="Delete" tone="link" ask="Delete this meeting for good?" className="flex flex-wrap items-center gap-2" />
        </div>
      ) : (
        <div className="mt-4 rounded-lg border border-line p-4">
          {mode === "edit" ? <MeetingForm m={m} d={d} done={close} /> : (
            <ActForm run={endFarmMeeting} hidden={{ id: m.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Was it held?"><select name="held" value={held} onChange={(e) => setHeld(e.target.value)} className={wide}><option value="yes">Yes</option><option value="no">No</option></select></Field>
                {held === "yes" && <Field label="How many came"><input name="came" type="number" inputMode="numeric" required min={1} max={99999} defaultValue={m.came} className={wide} /></Field>}
                {held === "yes" && <Field label="How many were women"><input name="women" type="number" inputMode="numeric" min={0} max={99999} defaultValue={m.women} className={wide} /></Field>}
              </div>
              {held === "yes" && <Field label="Problems raised" hint="Without names. For one person's problem, write a help call"><textarea name="problems" rows={3} maxLength={1500} defaultValue={m.problems} className={wide} /></Field>}
            </ActForm>
          )}
        </div>
      )}
    </li>
  );
}

export function FarmersMeetings() {
  const d = useView("admin.farmermeetings");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<MeetingShow | "">("");
  const kind = (m: Meeting): MeetingShow => (m.status !== "planned" ? m.status : m.day < d.today ? "write" : "coming");
  const names: Record<MeetingShow, string> = { coming: "Coming", write: "To write", held: "Held", missed: "Not held" };
  const list = d.meetings.filter((m) => !show || kind(m) === show);
  if (show === "coming") list.reverse();
  return (
    <div className="pb-8">
      <FarmersHead title="Village meetings" sub="The monthly farmers' meeting (Rythu Sabha) in each village. Public meetings of the party are made in Events." actions={d.on && !adding && <Add go={() => setAdding(true)}>Plan a meeting</Add>} />
      {!d.on ? <FarmersNotOn /> : (
        <div className="space-y-6">
          {adding && <Card title="New village meeting"><MeetingForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title={`Meetings (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(names) as MeetingShow[]).map((k) => ({ key: k, label: names[k], count: d.meetings.filter((m) => kind(m) === k).length }))} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((m) => <MeetingItem key={m.id} m={m} d={d} />)}</ul> : <p className="text-sm text-muted">{d.meetings.length ? "No meetings here." : "No meetings yet. Plan the first one."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- local leaders ---------- */

type Teams = ViewData<"admin.farmerteams">;
type Team = Teams["teams"][number];

function TeamEdit({ t, d, done }: { t?: Partial<Team>; d: Teams; done: () => void }) {
  return (
    <ActForm run={saveFarmTeam} hidden={t?.id ? { id: t.id } : {}} button="Save" keep onDone={done} extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Leader's name"><input name="leader" required maxLength={100} defaultValue={t?.leader} className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={t?.mobile} className={wide} /></Field>
      </div>
      <PlaceFields p={t} constituencies={d.constituencies} />
      <p className="text-[13px] text-muted">Leave the village empty for the leader of the mandal.</p>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="agreed" required className="mt-0.5 size-4 accent-teal-700" />The leader is 18 or older and agrees that we keep the name and number.</label>
    </ActForm>
  );
}

function TeamItem({ t, d }: { t: Team; d: Teams }) {
  const [edit, setEdit] = useState(false);
  const ago = -daysTo(t.last, dayIST());
  if (edit) return <li className="py-4"><TeamEdit t={t} d={d} done={() => setEdit(false)} /></li>;
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-52 flex-1">
        <p className="font-semibold">{t.leader} <span className="font-normal text-muted">· {t.village ? "Village leader" : "Mandal leader"}</span></p>
        <p className="text-[13px] text-muted">{placeOf(t)}</p>
      </div>
      <CallLink mobile={t.mobile}>{t.mobile}</CallLink>
      <Pill tone={t.quiet ? "gold" : "teal"}>{ago < 1 ? "Active today" : t.quiet ? `Quiet for ${ago} days` : `Active ${ago} day${ago === 1 ? "" : "s"} ago`}</Pill>
      <ActForm run={spokeFarmTeam} hidden={{ id: t.id }} button="Spoke today" tone="secondary" className="flex flex-wrap items-center gap-2" />
      <button type="button" onClick={() => setEdit(true)} className={textLink}>Change</button>
      <ActForm run={deleteFarmTeam} hidden={{ id: t.id }} button="Remove" tone="link" ask={`Remove ${t.leader} from the list?`} className="flex flex-wrap items-center gap-2" />
    </li>
  );
}

export function FarmersTeams() {
  const d = useView("admin.farmerteams");
  const [adding, setAdding] = useState<Partial<Team> | null>(null);
  const [show, setShow] = useState<"quiet" | "mandal" | "village" | "">("");
  const fits = (t: Team, k: typeof show) => !k || (k === "quiet" ? t.quiet : k === "village" ? !!t.village : !t.village);
  const list = d.teams.filter((t) => fits(t, show));
  const count = (k: "quiet" | "mandal" | "village") => d.teams.filter((t) => fits(t, k)).length;
  return (
    <div className="pb-8">
      <FarmersHead title="Teams" sub="Which mandals and villages have a leader, and which are quiet. They have no login: phone them." actions={d.on && !adding && <Add go={() => setAdding({})}>Add a leader</Add>} />
      {!d.on ? <FarmersNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label="Mandals with a leader" value={count("mandal")} />
            <StatCard label="Villages with a leader" value={count("village")} />
            <StatCard label="Quiet for a month" value={count("quiet")} hint="no call and no meeting for more than 30 days" />
          </div>
          {adding && <Card title="New local leader"><TeamEdit key={adding.leader} t={adding} d={d} done={() => setAdding(null)} /></Card>}
          <Card title={`Local leaders (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={[{ key: "quiet", label: "Quiet", count: count("quiet") }, { key: "mandal", label: "Mandals", count: count("mandal") }, { key: "village", label: "Villages", count: count("village") }]} />}>
            {list.length ? <ul className="-my-3 divide-y divide-line">{list.map((t) => <TeamItem key={t.id} t={t} d={d} />)}</ul> : <p className="text-sm text-muted">{d.teams.length ? "None here." : "No leaders yet. Add the first mandal or village leader."}</p>}
          </Card>
          {d.fromMap.length > 0 && (
            <Card title={`Appointed on the team map, not in this list yet (${d.fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {d.fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.leader}</p><p className="text-[13px] text-muted">{placeOf(t)}</p></div>
                    <button type="button" onClick={() => { setAdding(t); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cx(btn, secondary)}>Add with the number</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- monthly report ---------- */

const of = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: FarmNumbers) => [
  ["Problems answered in 7 days", of(n.answered, n.answeredOf)],
  ["Damaged fields reached in 24 hours", of(n.visited, n.visitedOf)],
  ["Tenants helped to get proof", n.tenants],
  ["Late crop payments released", n.payments],
  ["Villages with an active leader", n.villages],
] as const;

export function FarmersReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.farmersreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["New calls", d.total.calls], ["Closed", d.total.closed], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number][];
  const text = [
    `Farmers Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <FarmersHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <FarmersNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Answered in 7 days", "Fields in 24 hours", "Tenant proof", "Payments released", "Active villages", "New calls"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. A problem counts once it is answered or its 7 days are over, and crop damage has its own number. Family support is not counted here. <Link href={`${FARMERS}/teams`} className="font-semibold text-teal-700 underline print:hidden">See the teams</Link></p>
        </div>
      )}
    </div>
  );
}
