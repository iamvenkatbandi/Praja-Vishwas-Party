import { useState } from "react";
import { useSearchParams } from "react-router";
import Link from "@/components/Link";
import { addCouncilHelp, deleteCouncilHelp, deleteProTeam, didProTeam, saveProTeam, undoProTeam } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { councilSeats, proTeamKinds, proTeamName, type ProNumbers, type ProTeamKind } from "@/lib/professionals";
import { monthName, teamColours, type TeamColour } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, Pill } from "./legalParts";
import { PROS, ProHead, ProNotOn } from "./professionalsParts";
import { CopyText, PrintButton } from "./reportParts";
import { Add, Cancel, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { Card, StatCard, btn, cx, input, secondary } from "./ui";

/* Council voters, the local teams with their colours, and the month in numbers. */

const inline = "flex flex-wrap items-center gap-2";
const Out = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">{children}</a>;

/* ---------- council voters ---------- */

export function ProfessionalsVoters() {
  const d = useView("admin.provoters");
  const [adding, setAdding] = useState(false);
  const has = (state: "AP" | "TG") => d.seats.some((x) => councilSeats[x.id].state === state);
  return (
    <div className="pb-8">
      <ProHead title="Council voters" sub="How many graduates and teachers were helped with the voter form of the council (MLC) elections. Only numbers, no names." actions={d.on && !adding && <Add go={() => setAdding(true)}>Write a number</Add>} />
      {!d.on ? <ProNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label={`Helped in ${monthName(d.today.slice(0, 7))}`} value={d.month} tone={d.month ? "dark" : "default"} />
            <StatCard label="Helped in all" value={d.total} />
          </div>
          <Card title="The council seats of early 2027">
            <ul className="-my-3 divide-y divide-line">
              {d.seats.map((x) => {
                const seat = councilSeats[x.id];
                return <li key={x.id} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-52 flex-1"><p className="text-sm font-semibold">{seat.name}</p><p className="text-[13px] text-muted">{states[seat.state].en} · {seat.form} · {x.helped} helped</p></div><Pill tone={x.open ? "teal" : "gold"}>{x.open ? "Form is open" : `Opens ${fmtDay(seat.from)}`}</Pill></li>;
              })}
            </ul>
          </Card>
          <Card title="Helping with the form">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {has("TG") && <li><b>Telangana graduates:</b> a degree by 1 November 2023, and a home in the seat&rsquo;s area. New names can be added from the final list of 30 December 2026 <Out href="https://www.thehansindia.com/news/cities/hyderabad/over-1189-lakh-graduates-enrol-for-mlc-polls-1151629">until the last day for nominations</Out>.</li>}
              {has("AP") && <li><b>Andhra Pradesh teachers:</b> 3 of the last 6 years as a teacher in a high school or above. The online form is <Out href="https://www.thehansindia.com/news/cities/amaravati/teacher-mlc-rolls-opened-for-fresh-enrolment-1155096">open since 23 December 2026</Out>. Claims close on 12 January 2027 and the final list comes on <Out href="https://thesouthfirst.com/andhrapradesh/eci-reviews-electoral-roll-preparation-for-two-andhra-pradesh-teachers-mlc-constituencies/">2 February 2027</Out>.</li>}
              <li>These dates are from news reports. Check them with the Chief Electoral Officer of the state, or on <a href="tel:1950" className="font-semibold text-teal-700 underline">1950</a>, before you share them.</li>
              <li>This list is separate: a normal voter card is not enough. The person fills the form. Never keep a copy, a photo or a password.</li>
              <li>Never ask who the person votes for, and never give anything for filling the form.</li>
            </ul>
          </Card>
          {adding && (
            <Card title="People helped on one day">
              <ActForm run={addCouncilHelp} button="Save" keep onDone={() => setAdding(false)} className="space-y-4" extra={<Cancel go={() => setAdding(false)} />}>
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="Council seat"><select name="seat" required defaultValue={d.seats.length === 1 ? d.seats[0].id : ""} className={wide}><option value="" disabled>Choose</option>{d.seats.map((x) => <option key={x.id} value={x.id}>{councilSeats[x.id].name}</option>)}</select></Field>
                  <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
                  <Field label="People helped"><input name="helped" type="number" inputMode="numeric" required min={1} max={5000} className={wide} /></Field>
                </div>
                <PlaceFields constituencies={d.constituencies} mandal="none" village="none" />
              </ActForm>
            </Card>
          )}
          <Card title="Day by day">
            {d.list.length ? (
              <ul className="-my-3 divide-y divide-line">
                {d.list.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="w-14 font-display text-xl font-semibold tabular-nums">{v.helped}</span>
                    <div className="min-w-48 flex-1"><p className="text-sm font-semibold">{v.constituency || v.district}</p><p className="text-[13px] text-muted">{[fmtDay(v.day), councilSeats[v.seat].name, v.constituency && v.district, v.by].filter(Boolean).join(" · ")}</p></div>
                    <ActForm run={deleteCouncilHelp} hidden={{ id: v.id }} button="Delete" tone="link" ask="Delete this number for good?" className={inline} />
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted">No numbers yet.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- local teams ---------- */

type Teams = ViewData<"admin.proteams">;
type Team = Teams["teams"][number];
const colourTone = { green: "teal", yellow: "gold", red: "red" } as const;
const single = (k: ProTeamKind) => k === "village" || k === "ward";
const nameField: Record<Exclude<ProTeamKind, "village">, [string, string]> = { circle: ["Name of the circle", "Tenali doctors' circle"], expert: ["Name of the Expert Team", "Team 1, five villages in the north"], ward: ["Town and ward", "Tenali, ward 5"] };

function TeamForm({ t, d, done }: { t?: Partial<Team>; d: Teams; done: () => void }) {
  const [kind, setKind] = useState<ProTeamKind>(t?.kind ?? "circle");
  return (
    <ActForm run={saveProTeam} hidden={t?.id ? { id: t.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Kind"><select name="kind" value={kind} onChange={(e) => setKind(e.target.value as ProTeamKind)} className={wide}>{Object.entries(proTeamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {kind !== "village" && <Field label={nameField[kind][0]}><input name="name" required maxLength={80} defaultValue={t?.name} placeholder={nameField[kind][1]} className={wide} /></Field>}
      </div>
      <PlaceFields key={kind} p={t} constituencies={d.constituencies} mandal={kind === "village" || kind === "expert" ? "needed" : "none"} village={kind === "village" ? "needed" : "none"} />
      <div className="grid gap-3 md:grid-cols-4">
        <Field label={single(kind) ? "Contact's name" : "Leader's name"}><input name="leader" required maxLength={100} defaultValue={t?.leader} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={t?.mobile} autoComplete="off" className={wide} /></Field>
        <Field label="People, with this one"><input name="people" type="number" inputMode="numeric" required min={1} max={999} defaultValue={t?.people ?? 1} className={wide} /></Field>
        <Field label="How many are women"><input name="women" type="number" inputMode="numeric" min={0} max={999} defaultValue={t?.women ?? 0} className={wide} /></Field>
      </div>
      <label className={check}><input type="checkbox" name="agreed" required className={box} />The person is 18 or older, is not serving government staff, and agrees that we keep the name and number.</label>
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
          <p className="font-semibold">{proTeamName(t)} <span className="font-normal text-muted">· {proTeamKinds[t.kind]}</span></p>
          <p className="text-[13px] text-muted">{[t.mandal && `${t.mandal} mandal`, t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px] text-muted">{t.leader}, {t.people === 1 ? "alone" : `${t.people} people, ${t.women} ${t.women === 1 ? "woman" : "women"}`}</p>
          <p className="text-[13px]">{last ? `${fmtDay(last.day)}: ${last.what}` : "No activity written yet"}</p>
        </div>
        <CallLink mobile={t.mobile}>{t.mobile}</CallLink>
        <Pill tone={colourTone[t.colour]}>{teamColours[t.colour]}{t.missed > 0 && `: missed ${t.missed} month${t.missed === 1 ? "" : "s"}`}</Pill>
      </div>
      {mode === "" ? (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setMode("did")} className={cx(btn, secondary)}>Write an activity</button>
          <button type="button" onClick={() => setMode("edit")} className={textLink}>{t.colour === "red" ? "Change the leader" : "Change"}</button>
          <ActForm run={deleteProTeam} hidden={{ id: t.id }} button="Remove" tone="link" ask={`Remove ${proTeamName(t)} from the list?`} className={inline} />
          {t.acts.length > 0 && (
            <details className="w-full text-sm"><summary className={cx("cursor-pointer", textLink)}>{t.acts.length === 1 ? "1 activity" : `All ${t.acts.length} activities`}</summary>
              <ul className="mt-2 space-y-1.5">{t.acts.map((a, i) => <li key={`${a.day}${i}`} className="flex flex-wrap items-center gap-3 border-l-2 border-teal-100 pl-3 text-[13px]"><span><b>{fmtDay(a.day)}</b> · {a.what}</span><ActForm run={undoProTeam} hidden={{ id: t.id, day: a.day, what: a.what }} button="Delete" tone="link" className={inline} /></li>)}</ul>
            </details>
          )}
        </div>
      ) : (
        <ActForm run={didProTeam} hidden={{ id: t.id }} button="Save" keep onDone={close} className="mt-4 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <Field label="Day"><input name="day" type="date" required max={d.today} defaultValue={d.today} className={wide} /></Field>
            <Field label="What was done" hint="Something useful for the place. Without names"><input name="what" required minLength={3} maxLength={120} placeholder="Wrote down 4 questions in the village" className={wide} /></Field>
          </div>
        </ActForm>
      )}
    </li>
  );
}

export function ProfessionalsTeams() {
  const d = useView("admin.proteams");
  const [adding, setAdding] = useState<Partial<Team> | null>(null);
  const [show, setShow] = useState<TeamColour | "">("");
  const [kind, setKind] = useState<ProTeamKind | "">("");
  const near = d.teams.filter((t) => !kind || t.kind === kind);
  const list = near.filter((t) => !show || t.colour === show);
  const count = (c: TeamColour) => near.filter((t) => t.colour === c).length;
  return (
    <div className="pb-8">
      <ProHead title="Teams" sub="Town circles, Expert Teams, and village and ward contacts, each in its colour. They have no login: phone them and write down what they did." actions={d.on && !adding && <Add go={() => setAdding({})}>Add a team</Add>} />
      {!d.on ? <ProNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Green" value={count("green")} hint="did something useful, or started lately" />
            <StatCard label="Yellow" value={count("yellow")} hint="missed 1 or 2 months: call and help" />
            <StatCard label="Red" value={count("red")} hint="missed 3 months in a row: choose a new leader" />
          </div>
          {adding && <Card title="New team or contact"><TeamForm key={adding.leader} t={adding} d={d} done={() => setAdding(null)} /></Card>}
          <Card title={`Teams and contacts (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(teamColours) as TeamColour[]).map((k) => ({ key: k, label: teamColours[k], count: count(k) }))} />}>
            <select value={kind} onChange={(e) => setKind(e.target.value as ProTeamKind | "")} aria-label="Kind of team" className={cx(input, "mb-4")}><option value="">All kinds</option>{Object.entries(proTeamKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((t) => <TeamItem key={t.id} t={t} d={d} />)}</ul> : <p className="text-sm text-muted">{d.teams.length ? "None here." : "No teams yet. Add the first circle, Expert Team or contact."}</p>}
          </Card>
          {d.fromMap.length > 0 && (
            <Card title={`On the team map, not in this list yet (${d.fromMap.length})`}>
              <ul className="-my-3 divide-y divide-line">
                {d.fromMap.map(({ id, ...t }) => (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-52 flex-1"><p className="font-semibold">{t.leader}</p><p className="text-[13px] text-muted">{[proTeamName(t), proTeamKinds[t.kind], t.constituency && `${t.constituency} constituency`, t.district].filter(Boolean).join(" · ")}</p></div>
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

const share = (n: number, all: number) => (all ? `${n} of ${all}` : "None");
const five = (n: ProNumbers) => [
  ["Members with job and degree checked", n.experts],
  ["Mandals that held a Service Day", n.mandals],
  ["People helped", n.helped],
  ["Villages with an active contact", n.villages],
  ["Women in the local teams", share(n.women, n.people)],
] as const;

export function ProfessionalsReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.proreport", { month: params.get("month") ?? undefined });
  const go = (month: string) => setParams({ month });
  const area = d.area === "AP" || d.area === "TG" ? states[d.area].en : d.area || "Both states";
  const month = monthName(d.month);
  const more = [["New questions", d.total.calls], ["Answered in 7 days", share(d.total.answered, d.total.answeredOf)], ["Closed", d.total.closed], ...(d.late === null ? [] : [["Late now", d.late]])] as [string, number | string][];
  const text = [
    `Professionals Wing monthly report, ${area}`, `${month}${d.current ? " (so far)" : ""}`, "", ...five(d.total).map(([k, v]) => `${k}: ${v}`), "", ...more.map(([k, v]) => `${k}: ${v}`),
    ...(d.districts.length > 1 ? ["", ...d.districts.map((x) => `${x.district}: ${five(x).map(([, v]) => v).join(" | ")}`)] : []),
  ].join("\n");
  const th = "px-3 py-2 text-right first:text-left";
  return (
    <div className="pb-8">
      <ProHead title="Monthly report" sub={`${area} · ${month}${d.current ? " (so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          {d.previous && <button type="button" onClick={() => go(d.previous!)} className={cx(btn, secondary)}>Month before</button>}
          {d.next && <button type="button" onClick={() => go(d.next!)} className={cx(btn, secondary)}>Month after</button>}
          {d.on && <><CopyText text={text} /><PrintButton /></>}
        </div>
      } />
      {!d.on ? <ProNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">{five(d.total).map(([k, v]) => <StatCard key={k} label={k} value={v} />)}</div>
          <p className="text-sm text-muted">{more.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>
          <Card title="By district">
            {d.districts.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr>{["District", "Checked members", "Mandals with a Service Day", "People helped", "Villages", "Women", "New questions"].map((h) => <th key={h} className={cx(th, "font-medium")}>{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-line tabular-nums">{d.districts.map((x) => <tr key={`${x.state}${x.district}`}><td className={cx(th, "font-semibold")}>{x.district}</td>{five(x).map(([k, v]) => <td key={k} className={th}>{v}</td>)}<td className={th}>{x.calls}</td></tr>)}</tbody>
                </table>
              </div>
            ) : <p className="text-sm text-muted">Nothing was written down in this month.</p>}
          </Card>
          <p className="text-[13px] text-muted">Only numbers, so it can be shared with the party&rsquo;s leaders. It is made from the records by itself. People helped are those who got help at a Service Day, and those whose question was solved or partly solved; an expert&rsquo;s answer to another wing is counted there. Checked members and women are as they are today, also for an older month. <Link href={`${PROS}/teams`} className="font-semibold text-teal-700 underline print:hidden">See the teams</Link></p>
        </div>
      )}
    </div>
  );
}
