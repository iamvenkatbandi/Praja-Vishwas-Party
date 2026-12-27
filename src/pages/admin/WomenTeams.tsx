import { useState } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { deleteWomenTeam, didWomenTeam, saveWomenTeam, undoWomenTeam } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { BOOTH_WOMEN, spotName, womenTeamKinds, type WomenNumbers, type WomenTeamKind } from "@/lib/women";
import { monthName, teamColours, type TeamColour } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, Pill } from "./legalParts";
import { CopyText, PrintButton } from "./reportParts";
import { Add, Cancel, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { WOMEN, WomenHead, WomenNotOn } from "./womenParts";
import { Card, StatCard, btn, cx, input, secondary } from "./ui";

/* The local teams with their colours, and the month in numbers. */

const inline = "flex flex-wrap items-center gap-2";

/* ---------- local teams ---------- */

type Teams = ViewData<"admin.womenteams">;
type Team = Teams["teams"][number];
const colourTone = { green: "teal", yellow: "gold", red: "red" } as const;
const nameField = { ward: ["Town and ward", "Tenali, ward 5"], booth: ["Booth number and place", "Booth 114, Tenali"] } as const;

function TeamForm({ t, d, done }: { t?: Partial<Team>; d: Teams; done: () => void }) {
  const [kind, setKind] = useState<WomenTeamKind>(t?.kind ?? "village");
  return (
    <ActForm run={saveWomenTeam} hidden={t?.id ? { id: t.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Kind"><select name="kind" value={kind} onChange={(e) => setKind(e.target.value as WomenTeamKind)} className={wide}>{Object.entries(womenTeamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {kind !== "village" && <Field label={nameField[kind][0]}><input name="name" required maxLength={80} defaultValue={t?.name} placeholder={nameField[kind][1]} className={wide} /></Field>}
      </div>
      <PlaceFields key={kind} p={t} constituencies={d.constituencies} mandal={kind === "village" ? "needed" : "none"} village={kind === "village" ? "needed" : "none"} />
      <div className="grid gap-3 md:grid-cols-3">
        <Field label={kind === "booth" ? "First woman's name" : "Leader's name"}><input name="leader" required maxLength={100} defaultValue={t?.leader} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={t?.mobile} autoComplete="off" className={wide} /></Field>
        <Field label="Women, with her"><input name="people" type="number" inputMode="numeric" required min={1} max={999} defaultValue={t?.people ?? 1} className={wide} /></Field>
      </div>
      <label className={check}><input type="checkbox" name="agreed" required className={box} />She is 18 or older, is not serving government staff, and agrees that we keep her name and number.</label>
    </ActForm>
  );
}

function TeamItem({ t, d }: { t: Team; d: Teams }) {
  const [mode, setMode] = useState<"" | "edit" | "did">("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><TeamForm t={t} d={d} done={close} /></li>;
  const last = t.last;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{spotName(t)} <span className="font-normal text-muted">· {womenTeamKinds[t.kind]}</span></p>
          <p className="text-[13px] text-muted">{[t.mandal && `${t.mandal} mandal`, t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{t.leader}, {t.people === 1 ? "alone" : `${t.people} women`}</p>
          <p className="text-[13px]">{last ? `${fmtDay(last.day)}: ${last.what}` : "No activity written yet"}</p>
        </div>
        <CallLink mobile={t.mobile}>{t.mobile}</CallLink>
        {t.kind === "booth" && !t.full && <Pill tone="gold">Needs {BOOTH_WOMEN} women</Pill>}
        <Pill tone={colourTone[t.colour]}>{teamColours[t.colour]}{t.missed > 0 && `: missed ${t.missed} month${t.missed === 1 ? "" : "s"}`}</Pill>
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setMode("did")} className={cx(btn, secondary)}>Write an activity</button>
          <button type="button" onClick={() => setMode("edit")} className={textLink}>{t.colour === "red" ? "Change the leader" : "Change"}</button>
          <ActForm run={deleteWomenTeam} hidden={{ id: t.id }} button="Remove" tone="link" ask={`Remove ${spotName(t)} from the list?`} className={inline} />
          {t.acts.length > 0 && (
            <details className="w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>{t.acts.length === 1 ? "1 activity written here" : `${t.acts.length} activities written here`}</summary>
              <ul className="mt-2 space-y-1.5">{t.acts.map((a, i) => <li key={`${a.day}${i}`} className="flex flex-wrap items-center gap-3 border-l-2 border-teal-100 pl-3 text-[13px]"><span><b>{fmtDay(a.day)}</b> · {a.what}</span><ActForm run={undoWomenTeam} hidden={{ id: t.id, day: a.day, what: a.what }} button="Delete" tone="link" className={inline} /></li>)}</ul>
            </details>
          )}
        </div>
      ) : (
        <ActForm run={didWomenTeam} hidden={{ id: t.id }} button="Save" keep onDone={close} className="mt-4 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
            <Field label="What was done" hint="Something useful for the place. Without names"><input name="what" required minLength={3} maxLength={120} placeholder="Went with 3 women to the bank" className={wide} /></Field>
          </div>
        </ActForm>
      )}
    </li>
  );
}

export function WomenTeams() {
  const d = useView("admin.womenteams");
  const [adding, setAdding] = useState<Partial<Team> | null>(null);
  const [show, setShow] = useState<TeamColour | "">("");
  const [kind, setKind] = useState<WomenTeamKind | "">("");
  const near = d.teams.filter((t) => !kind || t.kind === kind);
  const list = near.filter((t) => !show || t.colour === show);
  const count = (c: TeamColour) => near.filter((t) => t.colour === c).length;
  return (
    <div className="pb-8">
      <WomenHead title="Teams" sub="Village and ward teams, and the two women in each booth, each in its colour. They have no login: phone them and write down what they did." actions={d.on && !adding && <Add go={() => setAdding({})}>Add a team</Add>} />
      {!d.on ? <WomenNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Green" value={count("green")} hint="did something useful, or started lately" />
            <StatCard label="Yellow" value={count("yellow")} hint="missed 1 or 2 months: call and help" />
            <StatCard label="Red" value={count("red")} hint="missed 3 months in a row: choose a new leader" />
          </div>
          {adding && <Card title="New team"><TeamForm key={adding.leader} t={adding} d={d} done={() => setAdding(null)} /></Card>}
          <Card title={`Teams (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(teamColours) as TeamColour[]).map((k) => ({ key: k, label: teamColours[k], count: count(k) }))} />}>
            <select value={kind} onChange={(e) => setKind(e.target.value as WomenTeamKind | "")} aria-label="Kind of team" className={cx(input, "mb-4")}><option value="">All kinds</option>{Object.entries(womenTeamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((t) => <TeamItem key={t.id} t={t} d={d} />)}</ul> : <p className="text-sm text-muted">{d.teams.length ? "None here." : "No teams yet. Add the first village, ward or booth."}</p>}
          </Card>
          {d.fromMap.length > 0 && (
            <Card title={`On the team map, not in this list yet (${d.fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {d.fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.leader}</p><p className="text-[13px] text-muted">{[spotName(t), womenTeamKinds[t.kind], t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p></div>
                    <button type="button" onClick={() => { setAdding(t); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cx(btn, secondary)}>Add with the number</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <p className="text-[13px] text-muted">The colour changes by itself on the first day of a month. The month in which a team starts is not counted. A held meeting counts by itself: write it only in <Link href={`${WOMEN}/meetings`} className="font-semibold text-teal-700 underline">Meetings</Link>.</p>
        </div>
      )}
    </div>
  );
}

/* ---------- monthly report ---------- */

const share = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: WomenNumbers) => [
  ["Villages and wards with an active leader", n.active],
  ["Meetings held", n.meetings],
  ["Help calls answered in 7 days", share(n.answered, n.answeredOf)],
  [`Booths with ${BOOTH_WOMEN} women`, n.booths],
  ["Women ready to contest", n.ready],
] as const;

export function WomenReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.womenreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["Women who came to meetings", d.total.came], ["New help calls", d.total.calls], ["Closed", d.total.closed], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number | string][];
  const text = [
    `Women's Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <WomenHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <WomenNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Active places", "Meetings", "Answered in 7 days", "Booths", "Ready women", "New calls"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. Private help is never counted here, because in a small place even a number can point to a woman. Booths and ready women are as they are today, also for an older month. <Link href={`${WOMEN}/teams`} className="font-semibold text-teal-700 underline print:hidden">See the teams</Link></p>
        </div>
      )}
    </div>
  );
}
