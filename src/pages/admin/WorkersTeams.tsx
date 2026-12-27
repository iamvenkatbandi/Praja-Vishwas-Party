import { useState } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { deleteWorkersTeam, didWorkersTeam, saveWorkersTeam, undoWorkersTeam } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { GROUP_MAX, GROUP_MIN, groupKinds, isGroup, placeTeamKinds, workersTeamKinds, workersTeamName, type WorkersNumbers, type WorkersTeamKind } from "@/lib/workers";
import { monthName, teamColours, type TeamColour } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill, Pill } from "./legalParts";
import { CopyText, PrintButton } from "./reportParts";
import { Add, Cancel, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { WORKERS, WorkersHead, WorkersNotOn } from "./workersParts";
import { Card, StatCard, btn, cx, input, secondary } from "./ui";

/* The work groups, the village and ward teams with their colours, and the month in numbers. */

type Teams = ViewData<"admin.workersteams">;
type Team = Teams["teams"][number];
const inline = "flex flex-wrap items-center gap-2";
const colourTone = { green: "teal", yellow: "gold", red: "red" } as const;

function TeamForm({ t, d, group, done }: { t?: Partial<Team>; d: Teams; group: boolean; done: () => void }) {
  const kinds: Record<string, string> = group ? groupKinds : placeTeamKinds;
  const [kind, setKind] = useState<WorkersTeamKind>(t?.kind ?? (group ? "adda" : "village"));
  const village = kind === "village";
  return (
    <ActForm run={saveWorkersTeam} hidden={t?.id ? { id: t.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Kind"><select name="kind" value={kind} onChange={(e) => setKind(e.target.value as WorkersTeamKind)} className={wide}>{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {!village && <Field label={group ? "Name of the group, with the town" : "Town and ward"}><input name="name" required maxLength={80} defaultValue={t?.name} placeholder={group ? "Auto stand, Tenali bus station" : "Tenali, ward 5"} className={wide} /></Field>}
      </div>
      <PlaceFields key={kind} p={t} constituencies={d.constituencies} mandal={village ? "needed" : "none"} village={village ? "needed" : "none"} />
      <div className="grid gap-3 md:grid-cols-4">
        <Field label="Leader's name"><input name="leader" required maxLength={100} defaultValue={t?.leader} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={t?.mobile} autoComplete="off" className={wide} /></Field>
        <Field label={group ? "Workers, with the leader" : "People, with the leader"}><input name="people" type="number" inputMode="numeric" required min={1} max={999} defaultValue={t?.people ?? 1} className={wide} /></Field>
        <Field label="Women among them"><input name="women" type="number" inputMode="numeric" min={0} max={999} defaultValue={t?.women ?? 0} className={wide} /></Field>
      </div>
      {group && (
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Fixed day of the meeting" hint="30 minutes, once a month"><input name="meets" maxLength={60} defaultValue={t?.meets} placeholder="First Sunday, 7 am" className={wide} /></Field>
          <Field label="Next meeting"><input name="next" type="date" min={d.today} defaultValue={t?.next && t.next >= d.today ? t.next : undefined} className={wide} /></Field>
        </div>
      )}
      <label className={check}><input type="checkbox" name="agreed" required className={box} />The leader is 18 or older, is not serving government staff, and agrees that we keep the name and number.</label>
    </ActForm>
  );
}

function TeamItem({ t, d }: { t: Team; d: Teams }) {
  const [mode, setMode] = useState<"" | "edit" | "did">("");
  const [met, setMet] = useState("yes");
  const group = isGroup(t);
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><TeamForm t={t} d={d} group={group} done={close} /></li>;
  const last = t.acts[0];
  const name = workersTeamName(t);
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{name} <span className="font-normal text-muted">· {workersTeamKinds[t.kind]}</span></p>
          <p className="text-[13px] text-muted">{[t.mandal && `${t.mandal} mandal`, t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{[`${t.leader}, ${t.people === 1 ? "alone" : `${t.people} ${group ? "workers" : "people"}`}`, t.women > 0 && `${t.women} ${t.women === 1 ? "woman" : "women"}`, t.meets].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px]">{last ? `${fmtDay(last.day)}: ${last.what}` : "Nothing written yet"}</p>
        </div>
        <CallLink mobile={t.mobile}>{t.mobile}</CallLink>
        {group && t.people < GROUP_MIN && <Pill tone="gold">Needs {GROUP_MIN} workers</Pill>}
        {group && t.people > GROUP_MAX && <Pill tone="gold">Make it 2 groups</Pill>}
        {t.next && (t.next < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={t.next} today={d.today} />)}
        <Pill tone={colourTone[t.colour]}>{teamColours[t.colour]}{t.missed > 0 && `: missed ${t.missed} month${t.missed === 1 ? "" : "s"}`}</Pill>
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setMode("did")} className={cx(btn, secondary)}>Write a meeting or activity</button>
          <button type="button" onClick={() => setMode("edit")} className={textLink}>{t.colour === "red" ? "Change the leader" : "Change"}</button>
          <ActForm run={deleteWorkersTeam} hidden={{ id: t.id }} button="Remove" tone="link" ask={`Remove ${name} from the list?`} className={inline} />
          {t.acts.length > 0 && (
            <details className="w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>{t.acts.length === 1 ? "1 activity written here" : `${t.acts.length} activities written here`}</summary>
              <ul className="mt-2 space-y-1.5">{t.acts.map((a, i) => <li key={`${a.day}${i}`} className="flex flex-wrap items-center gap-3 border-l-2 border-teal-100 pl-3 text-[13px]"><span><b>{fmtDay(a.day)}</b> · {a.met && "Meeting: "}{a.what}</span><ActForm run={undoWorkersTeam} hidden={{ id: t.id, day: a.day, what: a.what }} button="Delete" tone="link" className={inline} /></li>)}</ul>
            </details>
          )}
        </div>
      ) : (
        <ActForm run={didWorkersTeam} hidden={{ id: t.id }} button="Save" keep onDone={close} className="mt-4 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-[180px_180px_1fr]">
            <Field label="What it was"><select name="met" value={met} onChange={(e) => setMet(e.target.value)} className={wide}><option value="yes">Monthly meeting</option><option value="no">Another activity</option></select></Field>
            <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
            <Field label={met === "yes" ? "What it was about" : "What was done"} hint="Without names"><input name="what" required minLength={3} maxLength={120} placeholder={met === "yes" ? "Work diary and safety belts" : "Went with 4 workers to the labour office"} className={wide} /></Field>
          </div>
          {group && met === "yes" && <Field label="Next meeting"><input name="next" type="date" min={d.today} className={cx(wide, "sm:w-[180px]")} /></Field>}
        </ActForm>
      )}
    </li>
  );
}

function TeamsPage({ group, title, sub, add, none }: { group: boolean; title: string; sub: string; add: string; none: string }) {
  const d = useView("admin.workersteams");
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
      <WorkersHead title={title} sub={sub} actions={d.on && !adding && <Add go={() => setAdding({})}>{add}</Add>} />
      {!d.on ? <WorkersNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Green" value={count("green")} hint="met or did something useful, or started lately" />
            <StatCard label="Yellow" value={count("yellow")} hint="missed 1 or 2 months: call and help" />
            <StatCard label="Red" value={count("red")} hint="missed 3 months in a row: choose a new leader" />
          </div>
          {adding && <Card title={group ? "New work group" : "New team"}><TeamForm key={adding.leader} t={adding} d={d} group={group} done={() => setAdding(null)} /></Card>}
          <Card title={`${title} (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(teamColours) as TeamColour[]).map((k) => ({ key: k, label: teamColours[k], count: count(k) }))} />}>
            <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind" className={cx(input, "mb-4")}><option value="">All kinds</option>{Object.entries(group ? groupKinds : placeTeamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((t) => <TeamItem key={t.id} t={t} d={d} />)}</ul> : <p className="text-sm text-muted">{all.length ? "None here." : none}</p>}
          </Card>
          {fromMap.length > 0 && (
            <Card title={`On the team map, not in this list yet (${fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.leader}</p><p className="text-[13px] text-muted">{[workersTeamName(t), t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p></div>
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

export const WorkersGroups = () => <TeamsPage group title="Work groups" sub="Workers who already gather at one place: an adda, a stand, a market yard. 10 to 50 in each, and one meeting of 30 minutes a month." add="Add a work group" none="No work groups yet. Start with the 2 biggest kinds of work in one town." />;
export const WorkersTeams = () => <TeamsPage group={false} title="Teams" sub="The village teams and the ward leaders, each in its colour. A village team meets once a month, for 1 hour after work." add="Add a team" none="No teams yet. Add the first village or ward." />;

/* ---------- monthly report ---------- */

const share = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: WorkersNumbers) => [
  ["Active villages, wards and work groups", n.active],
  ["Meetings held", n.meetings],
  ["Workers who got a card", n.cards],
  ["Pay and accident cases closed", n.cases],
  ["Women in the local teams", share(n.women, n.people)],
] as const;

export function WorkersReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.workersreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["New help calls", d.total.calls], ["Answered in 7 days", share(d.total.answered, d.total.answeredOf)], ["New accidents", d.total.accidents], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number | string][];
  const text = [
    `Workers' Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <WorkersHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <WorkersNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Active", "Meetings", "Cards", "Cases closed", "Women", "New calls", "New accidents"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td><td className={th}>{x.accidents}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. A card counts in the month in which it was written down. The women are as they are today, also for an older month. <Link href={`${WORKERS}/groups`} className="font-semibold text-teal-700 underline print:hidden">See the work groups</Link></p>
        </div>
      )}
    </div>
  );
}
