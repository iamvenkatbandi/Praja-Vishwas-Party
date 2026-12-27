import { useState } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { deleteYouthHelper, deleteYouthTeam, didYouthTeam, gaveBlood, saveYouthHelper, saveYouthTeam, undoYouthTeam } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { bloodGroups, reliefSkills, teamColours, teamKinds, youthTeamName, type BloodGroup, type ReliefSkill, type TeamColour, type TeamKind, type YouthNumbers } from "@/lib/youth";
import { monthName } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, Pill } from "./legalParts";
import { CopyText, PrintButton } from "./reportParts";
import { Add, AgreeBox, Cancel, Options, PlaceFields, WingNotOn, box, check, placeOf, textLink, wide } from "./wingParts";
import { YOUTH, YouthHead } from "./youthParts";
import { Card, StatCard, btn, cx, input, secondary } from "./ui";

/* Blood donors and the relief team, the local teams with their colours, and the month in numbers. */

const inline = "flex flex-wrap items-center gap-2";

/* ---------- blood and relief ---------- */

type Helpers = ViewData<"admin.youthhelpers">;
type Helper = Helpers["helpers"][number];

function HelperForm({ h, d, done }: { h?: Helper; d: Helpers; done: () => void }) {
  const [gives, setGives] = useState(h ? !!h.blood : true);
  return (
    <ActForm run={saveYouthHelper} hidden={h ? { id: h.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <AgreeBox adult="The person is 18 or older, and wants to be called when help is needed." />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Name"><input name="name" required maxLength={100} defaultValue={h?.name} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={h?.mobile} autoComplete="off" className={wide} /></Field>
      </div>
      <PlaceFields p={h} constituencies={d.constituencies} mandal="known" />
      <label className={cx(check, "font-semibold")}><input type="checkbox" name="gives" checked={gives} onChange={(e) => setGives(e.target.checked)} className={box} />Will give blood</label>
      {gives && (
        <div className="grid gap-3 md:grid-cols-3">
          <Field label="Blood group"><select name="group" required defaultValue={h?.blood?.group ?? ""} className={wide}><option value="" disabled>Choose</option>{bloodGroups.map((g) => <option key={g}>{g}</option>)}</select></Field>
          <Field label="Man or woman" hint="A man waits 90 days between two donations, a woman 120"><select name="sex" required defaultValue={h?.blood ? (h.blood.woman ? "woman" : "man") : ""} className={wide}><Options list={{ man: "Man", woman: "Woman" }} /></select></Field>
          <Field label="Last gave blood, if ever"><input name="last" type="date" max={d.today} defaultValue={h?.blood?.last} className={wide} /></Field>
        </div>
      )}
      <fieldset>
        <legend className="text-sm font-semibold">Will help in floods and cyclones with</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">{Object.entries(reliefSkills).map(([k, v]) => <label key={k} className={check}><input type="checkbox" name="relief" value={k} defaultChecked={h?.relief?.includes(k as ReliefSkill)} className={box} />{v}</label>)}</div>
      </fieldset>
      <p className="text-[13px] text-muted">Never write an illness or a medicine. The blood bank asks about health and decides who can give.</p>
    </ActForm>
  );
}

function HelperItem({ h, d }: { h: Helper; d: Helpers }) {
  const [mode, setMode] = useState<"" | "edit" | "gave">("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><HelperForm h={h} d={d} done={close} /></li>;
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-3">
        {h.blood && <span className="w-12 font-display text-xl font-semibold text-red-800">{h.blood.group}</span>}
        <div className="min-w-48 flex-1">
          <p className="font-semibold">{h.name}</p>
          <p className="text-[13px] text-muted">{placeOf(h)}</p>
          {h.relief && <p className="text-[13px] text-muted">Relief: {h.relief.map((k) => reliefSkills[k]).join(", ")}</p>}
        </div>
        {h.blood && (h.from ? <Pill tone="grey">Can give from {fmtDay(h.from)}</Pill> : <Pill tone="teal">Can be asked now</Pill>)}
        <CallLink mobile={h.mobile}>{h.mobile}</CallLink>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {h.blood && mode === "" && <button type="button" onClick={() => setMode("gave")} className={textLink}>Gave blood</button>}
        <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
        <ActForm run={deleteYouthHelper} hidden={{ id: h.id }} button="Remove" tone="link" ask={`Remove ${h.name} and the number for good?`} className={inline} />
      </div>
      {mode === "gave" && (
        <ActForm run={gaveBlood} hidden={{ id: h.id }} button="Save" keep onDone={close} className="mt-3 flex flex-wrap items-end gap-3" extra={<Cancel go={close} />}>
          <Field label="Day they gave blood"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={input} /></Field>
        </ActForm>
      )}
    </li>
  );
}

type HelpShow = "blood" | "relief";
export function YouthHelpers() {
  const d = useView("admin.youthhelpers");
  const { me: u } = useView("admin.panel");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<HelpShow | "">("blood");
  const [group, setGroup] = useState<BloodGroup | "">("");
  const [skill, setSkill] = useState<ReliefSkill | "">("");
  const [district, setDistrict] = useState("");
  const fits = (h: Helper, k: HelpShow | "") => !k || !!h[k];
  const near = d.helpers.filter((h) => !district || h.district === district);
  const list = near.filter((h) => fits(h, show) && (show !== "blood" || !group || h.blood?.group === group) && (show !== "relief" || !skill || h.relief?.includes(skill)));
  const districts = [...new Set(d.helpers.map((h) => h.district))].sort();
  return (
    <div className="pb-8">
      <YouthHead title="Blood and relief" sub="Adults who agreed to give blood, and the relief team for floods and cyclones. Call them only when help is needed." actions={d.on && !adding && <Add go={() => setAdding(true)}>Add a person</Add>} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label="Donors who can be asked now" value={d.helpers.filter((h) => h.blood && !h.from).length} hint={`of ${d.helpers.filter((h) => h.blood).length} donors`} />
            <StatCard label="In the relief team" value={d.helpers.filter((h) => h.relief).length} />
          </div>
          {adding && <Card title="New donor or relief helper"><HelperForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title="When blood is needed">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm">
              <li>Look for stock in the blood banks on <a href="https://eraktkosh.mohfw.gov.in" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">e-RaktKosh</a>, and ask the hospital which group it accepts.</li>
              <li>Phone the donors below who are near. Give no donor&rsquo;s number to the family unless the donor says yes.</li>
              <li>Nobody pays or is paid for blood. A donor is 18 to 65 years old and weighs at least 45 kg.</li>
              <li>After the donation, choose Gave blood, so that nobody calls the donor too early.</li>
            </ol>
          </Card>
          <Card title={`${show === "relief" ? "Relief team" : show === "blood" ? "Blood donors" : "Everybody"} (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={[{ key: "blood", label: "Blood", count: near.filter((h) => h.blood).length }, { key: "relief", label: "Relief team", count: near.filter((h) => h.relief).length }]} />}>
            <div className="mb-2 flex flex-wrap gap-2">
              {show === "blood" && <select value={group} onChange={(e) => setGroup(e.target.value as BloodGroup | "")} aria-label="Blood group" className={input}><option value="">All blood groups</option>{bloodGroups.map((g) => <option key={g}>{g}</option>)}</select>}
              {show === "relief" && <select value={skill} onChange={(e) => setSkill(e.target.value as ReliefSkill | "")} aria-label="Kind of help" className={input}><option value="">All kinds of help</option>{Object.entries(reliefSkills).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
              {!u.scopeDistrict && districts.length > 1 && <select value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="District" className={input}><option value="">All districts</option>{districts.map((x) => <option key={x}>{x}</option>)}</select>}
            </div>
            {list.length ? <ul className="divide-y divide-line">{list.map((h) => <HelperItem key={h.id} h={h} d={d} />)}</ul> : <p className="text-sm text-muted">{d.helpers.length ? "Nobody here." : "Nobody yet. Add the first adult who agrees."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- local teams ---------- */

type Teams = ViewData<"admin.youthteams">;
type Team = Teams["teams"][number];
const colourTone = { green: "teal", yellow: "gold", red: "red" } as const;

function TeamForm({ t, d, done }: { t?: Partial<Team>; d: Teams; done: () => void }) {
  const [kind, setKind] = useState<TeamKind>(t?.kind ?? "village");
  return (
    <ActForm run={saveYouthTeam} hidden={t?.id ? { id: t.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Team of a"><select name="kind" value={kind} onChange={(e) => setKind(e.target.value as TeamKind)} className={wide}>{Object.entries(teamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {kind !== "village" && <Field label={kind === "ward" ? "Town and ward" : "Booth number and place"}><input name="name" required maxLength={80} defaultValue={t?.name} placeholder={kind === "ward" ? "Tenali, ward 5" : "Booth 112, high school"} className={wide} /></Field>}
      </div>
      <PlaceFields key={kind === "village" ? "v" : "o"} p={t} constituencies={d.constituencies} mandal={kind === "village" ? "needed" : "none"} village={kind === "village" ? "needed" : "none"} />
      {kind === "booth" && <p className="text-[13px] text-muted">Write the constituency too: booth numbers are the same in every constituency.</p>}
      <div className="grid gap-3 md:grid-cols-4">
        <Field label={kind === "booth" ? "First volunteer" : "Leader's name"}><input name="leader" required maxLength={100} defaultValue={t?.leader} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={t?.mobile} autoComplete="off" className={wide} /></Field>
        <Field label="People in the team"><input name="people" type="number" inputMode="numeric" required min={1} max={999} defaultValue={t?.people ?? 1} className={wide} /></Field>
        <Field label="How many are women"><input name="women" type="number" inputMode="numeric" min={0} max={999} defaultValue={t?.women ?? 0} className={wide} /></Field>
      </div>
      <label className={check}><input type="checkbox" name="agreed" required className={box} />The person is 18 or older and agrees that we keep the name and number.</label>
    </ActForm>
  );
}

function TeamItem({ t, d }: { t: Team; d: Teams }) {
  const [mode, setMode] = useState<"" | "edit" | "did">("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><TeamForm t={t} d={d} done={close} /></li>;
  const last = t.acts[0];
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{youthTeamName(t)} <span className="font-normal text-muted">· {teamKinds[t.kind]}</span></p>
          <p className="text-[13px] text-muted">{[t.mandal && `${t.mandal} mandal`, t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{t.leader}, {t.people === 1 ? "alone" : `team of ${t.people}, ${t.women} ${t.women === 1 ? "woman" : "women"}`}{t.kind === "booth" && t.people < 2 && <b className="font-medium text-gold-600"> · Find a second volunteer</b>}</p>
          <p className="text-[13px]">{last ? `${fmtDay(last.day)}: ${last.what}` : "No activity written yet"}</p>
        </div>
        <CallLink mobile={t.mobile}>{t.mobile}</CallLink>
        <Pill tone={colourTone[t.colour]}>{teamColours[t.colour]}{t.missed > 0 && `: missed ${t.missed} month${t.missed === 1 ? "" : "s"}`}</Pill>
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setMode("did")} className={cx(btn, secondary)}>Write an activity</button>
          <button type="button" onClick={() => setMode("edit")} className={textLink}>{t.colour === "red" ? "Change the leader" : "Change"}</button>
          <ActForm run={deleteYouthTeam} hidden={{ id: t.id }} button="Remove" tone="link" ask={`Remove the team of ${youthTeamName(t)} from the list?`} className={inline} />
          {t.acts.length > 0 && (
            <details className="w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>{t.acts.length === 1 ? "1 activity" : `All ${t.acts.length} activities`}</summary>
              <ul className="mt-2 space-y-1.5">{t.acts.map((a, i) => <li key={`${a.day}${i}`} className="flex flex-wrap items-center gap-3 border-l-2 border-teal-100 pl-3 text-[13px]"><span><b>{fmtDay(a.day)}</b> · {a.what}</span><ActForm run={undoYouthTeam} hidden={{ id: t.id, day: a.day, what: a.what }} button="Delete" tone="link" className={inline} /></li>)}</ul>
            </details>
          )}
        </div>
      ) : (
        <ActForm run={didYouthTeam} hidden={{ id: t.id }} button="Save" keep onDone={close} className="mt-4 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
            <Field label="What the team did" hint="Something useful for the place. Without names"><input name="what" required minLength={3} maxLength={120} placeholder="Blood donation camp, 24 gave" className={wide} /></Field>
          </div>
        </ActForm>
      )}
    </li>
  );
}

export function YouthTeams() {
  const d = useView("admin.youthteams");
  const [adding, setAdding] = useState<Partial<Team> | null>(null);
  const [show, setShow] = useState<TeamColour | "">("");
  const [kind, setKind] = useState<TeamKind | "">("");
  const of = d.teams.filter((t) => !kind || t.kind === kind);
  const list = of.filter((t) => !show || t.colour === show);
  const count = (c: TeamColour) => of.filter((t) => t.colour === c).length;
  return (
    <div className="pb-8">
      <YouthHead title="Teams" sub="Each village, ward and booth team in its colour. They have no login: phone them and write down what they did." actions={d.on && !adding && <Add go={() => setAdding({})}>Add a team</Add>} />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Green" value={count("green")} hint="did a useful activity, or started lately" />
            <StatCard label="Yellow" value={count("yellow")} hint="missed 1 or 2 months: call and help" />
            <StatCard label="Red" value={count("red")} hint="missed 3 months in a row: choose a new leader" />
          </div>
          {adding && <Card title="New team"><TeamForm key={adding.leader} t={adding} d={d} done={() => setAdding(null)} /></Card>}
          <Card title={`Teams (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(teamColours) as TeamColour[]).map((k) => ({ key: k, label: teamColours[k], count: count(k) }))} />}>
            <select value={kind} onChange={(e) => setKind(e.target.value as TeamKind | "")} aria-label="Kind of team" className={cx(input, "mb-4")}><option value="">Villages, wards and booths</option>{Object.entries(teamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((t) => <TeamItem key={t.id} t={t} d={d} />)}</ul> : <p className="text-sm text-muted">{d.teams.length ? "None here." : "No teams yet. Add the first village, ward or booth team."}</p>}
          </Card>
          {d.fromMap.length > 0 && (
            <Card title={`On the team map, not in this list yet (${d.fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {d.fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.leader}</p><p className="text-[13px] text-muted">{[youthTeamName(t), t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p></div>
                    <button type="button" onClick={() => { setAdding(t); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={cx(btn, secondary)}>Add with the number</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <p className="text-[13px] text-muted">The colour changes by itself on the first day of a month. The month in which a team starts is not counted.</p>
        </div>
      )}
    </div>
  );
}

/* ---------- monthly report ---------- */

const of = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: YouthNumbers) => [
  ["People who got a job", n.jobs],
  ["Problems answered in 7 days", of(n.answered, n.answeredOf)],
  ["Villages and wards with an active team", n.teams],
  ["Booths with 2 volunteers", n.booths],
  ["Women in the local teams", of(n.women, n.people)],
] as const;

export function YouthReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.youthreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["New calls", d.total.calls], ["Closed", d.total.closed], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number][];
  const text = [
    `Youth Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <YouthHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <WingNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Got a job", "Answered in 7 days", "Active teams", "Booths", "Women", "New calls"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. A problem counts once it is answered or its 7 days are over. Jobs are those from help calls, job news and job fairs together. Booths and women are as the teams are today, also for an older month. Private help is not counted here. <Link href={`${YOUTH}/teams`} className="font-semibold text-teal-700 underline print:hidden">See the teams</Link></p>
        </div>
      )}
    </div>
  );
}
