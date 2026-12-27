import { useState } from "react";
import { deleteWomanLeader, deleteWomenMeeting, endWomenMeeting, saveWomanLeader, saveWomenMeeting, setLeaderCourse } from "@/actions";
import { useView } from "@/lib/api";
import { LEADERS_NEEDED, contestAge, leaderAims, leaderCourses, meetingKinds, spotName, type LeaderAim, type LeaderCourse, type MeetingKind } from "@/lib/women";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill, Pill } from "./legalParts";
import { WomenHead, WomenNotOn } from "./womenParts";
import { Add, Cancel, Options, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { Card, btn, cx, secondary } from "./ui";

/* The monthly meetings, and the women who want to contest. */

const inline = "flex flex-wrap items-center gap-2";
const row = "mt-2 flex flex-wrap items-center gap-4";
const panel = "mt-4 rounded-lg border border-line p-4";

/* ---------- meetings ---------- */

type Meetings = ViewData<"admin.womenmeetings">;
type Meeting = Meetings["meetings"][number];

function MeetingForm({ m, d, done }: { m?: Meeting; d: Meetings; done: () => void }) {
  const [kind, setKind] = useState<MeetingKind>(m?.kind ?? "village");
  return (
    <ActForm run={saveWomenMeeting} hidden={m ? { id: m.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Where"><select name="kind" value={kind} onChange={(e) => setKind(e.target.value as MeetingKind)} className={wide}>{Object.entries(meetingKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Date"><input name="day" type="date" required defaultValue={m?.day} className={wide} /></Field>
        <Field label="Topic"><input name="topic" required minLength={3} maxLength={120} defaultValue={m?.topic} placeholder="How a savings group gets a bank loan" className={wide} /></Field>
        <Field label="Place of the meeting" hint="A place where women can sit and talk freely"><input name="spot" maxLength={120} defaultValue={m?.spot} placeholder="Community hall near the temple" className={wide} /></Field>
        {kind === "ward" && <Field label="Town and ward"><input name="name" required maxLength={80} defaultValue={m?.name} placeholder="Tenali, ward 5" className={wide} /></Field>}
      </div>
      <PlaceFields key={kind} p={m} constituencies={d.constituencies} mandal={kind === "village" ? "needed" : "none"} village={kind === "village" ? "needed" : "none"} />
    </ActForm>
  );
}

function MeetingItem({ m, d }: { m: Meeting; d: Meetings }) {
  const [mode, setMode] = useState<"" | "edit" | "end">("");
  const [held, setHeld] = useState("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><MeetingForm m={m} d={d} done={close} /></li>;
  const planned = m.status === "planned";
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{spotName(m)} <span className="font-normal text-muted">· {fmtDay(m.day)}</span></p>
          <p className="text-sm">{m.topic}</p>
          <p className="text-[13px] text-muted">{[m.spot, m.mandal && `${m.mandal} mandal`, m.constituency && `${m.constituency} constituency`, m.district].filter(Boolean).join(" · ")}</p>
        </div>
        {planned ? (m.day < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={m.day} today={d.today} />) : m.status === "held" ? <Pill tone="teal">{m.came} women came</Pill> : <Pill tone="grey">Not held</Pill>}
      </div>
      {mode === "" && (
        <div className={row}>
          {m.day <= d.today && <button type="button" onClick={() => { setHeld(planned ? "" : m.status === "held" ? "yes" : "no"); setMode("end"); }} className={planned ? cx(btn, secondary) : textLink}>{planned ? "Write what happened" : "Correct the number"}</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
          <ActForm run={deleteWomenMeeting} hidden={{ id: m.id }} button="Delete" tone="link" ask={`Delete the meeting of ${spotName(m)}?`} className={inline} />
        </div>
      )}
      {mode === "end" && (
        <div className={panel}>
          <ActForm run={endWomenMeeting} hidden={{ id: m.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Was it held?"><select name="held" required value={held} onChange={(e) => setHeld(e.target.value)} className={wide}><Options list={{ yes: "Yes", no: "No" }} /></select></Field>
              {held === "yes" && <Field label="How many women came"><input name="came" type="number" inputMode="numeric" required min={1} max={9999} defaultValue={m.came} className={wide} /></Field>}
            </div>
            <p className="text-[13px] text-muted">Only the number. We keep no list of the women who came.</p>
          </ActForm>
        </div>
      )}
    </li>
  );
}

type MeetingShow = Meeting["status"];
const meetingShows: Record<MeetingShow, string> = { planned: "Planned", held: "Held", missed: "Not held" };
export function WomenMeetings() {
  const d = useView("admin.womenmeetings");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<MeetingShow | "">("planned");
  const list = d.meetings.filter((m) => !show || m.status === show);
  return (
    <div className="pb-8">
      <WomenHead title="Meetings" sub="One meeting a month in each village and ward, on one useful topic. A held meeting counts for the team's colour." actions={d.on && !adding && <Add go={() => setAdding(true)}>Plan a meeting</Add>} />
      {!d.on ? <WomenNotOn /> : (
        <div className="space-y-6">
          {adding && <Card title="New meeting"><MeetingForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title="Rules of the meeting">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>Every woman may come, member or not. Nobody is asked for money or a vote.</li>
              <li>Never ask about a problem at home in front of others. Tell everybody the number 181, and say that a woman can talk to us alone.</li>
              <li>No photo of the women who come, unless each one says yes.</li>
            </ul>
          </Card>
          <Card title={`Meetings (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(meetingShows) as MeetingShow[]).map((k) => ({ key: k, label: meetingShows[k], count: d.meetings.filter((m) => m.status === k).length }))} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((m) => <MeetingItem key={m.id} m={m} d={d} />)}</ul> : <p className="text-sm text-muted">{d.meetings.length ? "None here." : "None yet. Plan the first one."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- women who want to contest ---------- */

type Leaders = ViewData<"admin.womenleaders">;
type Leader = Leaders["leaders"][number];

function LeaderForm({ l, d, done }: { l?: Leader; d: Leaders; done: () => void }) {
  const [aim, setAim] = useState<LeaderAim | "">(l?.aim ?? "");
  return (
    <ActForm run={saveWomanLeader} hidden={l ? { id: l.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Her name"><input name="name" required maxLength={100} defaultValue={l?.name} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={l?.mobile} autoComplete="off" className={wide} /></Field>
        <Field label="Which seat does she want to contest?"><select name="aim" required value={aim} onChange={(e) => setAim(e.target.value as LeaderAim)} className={wide}><Options list={leaderAims} /></select></Field>
        <Field label="Her work for the area now"><input name="work" maxLength={200} defaultValue={l?.work} placeholder="Leads 12 savings groups" className={wide} /></Field>
      </div>
      <PlaceFields p={l} constituencies={d.constituencies} mandal="known" />
      <label className={check}><input type="checkbox" name="agreed" required className={box} />She wants this herself, and agrees that we keep her name and number for the training.</label>
      <label className={check}><input type="checkbox" name="fit" required className={box} />She is {aim ? contestAge[aim] : "21"} or older, and is not serving government staff.</label>
    </ActForm>
  );
}

function LeaderItem({ l, d }: { l: Leader; d: Leaders }) {
  const [edit, setEdit] = useState(false);
  if (edit) return <li className="py-4"><LeaderForm l={l} d={d} done={() => setEdit(false)} /></li>;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{l.name} <span className="font-normal text-muted">· {l.constituency}</span></p>
          <p className="text-[13px] text-muted">{[leaderAims[l.aim], l.village, l.mandal && `${l.mandal} mandal`, l.district].filter(Boolean).join(" · ")}</p>
          {l.work && <p className="text-[13px]">{l.work}</p>}
        </div>
        <Pill tone={l.ready ? "teal" : "gold"}>{l.ready ? "Ready to contest" : "In training"}</Pill>
        <CallLink mobile={l.mobile}>{l.mobile}</CallLink>
      </div>
      <div className={row}>
        {(Object.keys(leaderCourses) as LeaderCourse[]).map((k) => (
          <ActForm key={k} run={setLeaderCourse} hidden={{ id: l.id, course: k, done: l.done[k] ? "no" : "yes" }} button={l.done[k] ? `✓ ${leaderCourses[k]}, ${fmtDay(l.done[k]!)}` : `Finished: ${leaderCourses[k]}`} tone={l.done[k] ? "link" : "secondary"} ask={l.done[k] ? `Take back ${leaderCourses[k]} for ${l.name}?` : undefined} className={inline} />
        ))}
        <button type="button" onClick={() => setEdit(true)} className={textLink}>Change</button>
        <ActForm run={deleteWomanLeader} hidden={{ id: l.id }} button="Remove" tone="link" ask={`Remove ${l.name} and the number for good?`} className={inline} />
      </div>
    </li>
  );
}

export function WomenLeaders() {
  const d = useView("admin.womenleaders");
  const [adding, setAdding] = useState(false);
  const [seat, setSeat] = useState("");
  const [show, setShow] = useState<"ready" | "training" | "">("");
  const near = d.leaders.filter((l) => !seat || `${l.district}/${l.constituency}` === seat);
  const list = near.filter((l) => !show || l.ready === (show === "ready"));
  return (
    <div className="pb-8">
      <WomenHead title="Women leaders" sub={`Women who want to contest, and their training. The aim is ${LEADERS_NEEDED} ready women in each constituency. The party decides later who gets a ticket: this list is no promise.`} actions={d.on && !adding && <Add go={() => setAdding(true)}>Add a woman</Add>} />
      {!d.on ? <WomenNotOn /> : (
        <div className="space-y-6">
          {adding && <Card title="New woman leader"><LeaderForm d={d} done={() => setAdding(false)} /></Card>}
          {d.seats.length > 0 && (
            <Card title="By constituency">
              <ul className="-my-3 divide-y divide-line">
                {d.seats.map((x) => (
                  <li key={`${x.state}${x.district}${x.constituency}`} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-48 flex-1"><p className="text-sm font-semibold">{x.constituency}</p><p className="text-[13px] text-muted">{x.district} · {x.all} in the list</p></div>
                    <Pill tone={x.ready >= LEADERS_NEEDED ? "teal" : "gold"}>{x.ready} of {LEADERS_NEEDED} ready</Pill>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title={`Women (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={[{ key: "ready", label: "Ready", count: near.filter((l) => l.ready).length }, { key: "training", label: "In training", count: near.filter((l) => !l.ready).length }]} />}>
            {d.seats.length > 1 && <select value={seat} onChange={(e) => setSeat(e.target.value)} aria-label="Constituency" className={cx(wide, "mb-4 sm:w-72")}><option value="">All constituencies</option>{d.seats.map((x) => <option key={`${x.state}${x.district}${x.constituency}`} value={`${x.district}/${x.constituency}`}>{x.constituency}, {x.district}</option>)}</select>}
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((l) => <LeaderItem key={l.id} l={l} d={d} />)}</ul> : <p className="text-sm text-muted">{d.leaders.length ? "Nobody here." : "Nobody yet. Ask the village and ward teams who wants to lead."}</p>}
          </Card>
          <p className="text-[13px] text-muted">Training: {Object.values(leaderCourses).join(", ").toLowerCase()}. The law asks for {contestAge.local} years for a village, ward, mandal or town seat and {contestAge.assembly} years for the Assembly. A lawyer checks each woman&rsquo;s papers before a nomination.</p>
        </div>
      )}
    </div>
  );
}
