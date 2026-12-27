import { useState } from "react";
import { checkProExpert, deleteProExpert, deleteServiceDay, endServiceDay, readyProExpert, saveProExpert, saveServiceDay, setDayExperts } from "@/actions";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { expertJobs, expertPlaces, type ExpertJob } from "@/lib/professionals";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill, Pill } from "./legalParts";
import { ProHead, ProNotOn } from "./professionalsParts";
import { Add, AgreeBox, Cancel, Options, PlaceFields, box, check, placeOf, textLink, wide } from "./wingParts";
import { Card, StatCard, btn, cx, fmtDate, input, secondary } from "./ui";

/* The experts who give time, and the free Service Days. */

const inline = "flex flex-wrap items-center gap-2";
const row = "mt-2 flex flex-wrap items-center gap-4";
const panel = "mt-4 rounded-lg border border-line p-4";

/* ---------- experts ---------- */

type Experts = ViewData<"admin.proexperts">;
type Expert = Experts["experts"][number];

function ExpertForm({ e, d, done }: { e?: Expert; d: Experts; done: () => void }) {
  const [works, setWorks] = useState<string>(e?.works ?? "");
  return (
    <ActForm run={saveProExpert} hidden={e ? { id: e.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <Field label="Where does the person work? Ask this first."><select name="works" required value={works} onChange={(x) => setWorks(x.target.value)} className={cx(wide, "md:w-1/2")}><Options list={expertPlaces} /></select></Field>
      {works === "government" ? <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900">Serving government staff cannot work for a party: their service rules forbid it. Thank them, and do not write them down. They can join after they retire.</p> : works !== "" && (
        <>
          {works === "ask" && <label className={cx(check, "rounded-md bg-gold-50 px-4 py-3")}><input type="checkbox" name="legalOk" required defaultChecked={e?.legalOk} className={box} />I asked the Legal Wing. This person&rsquo;s service rules allow it.</label>}
          <AgreeBox adult="The person is 18 or older, gives time for free, and is asked again before anybody gets the phone number." />
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Name"><input name="name" required maxLength={100} defaultValue={e?.name} autoComplete="off" className={wide} /></Field>
            <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} defaultValue={e?.mobile} autoComplete="off" className={wide} /></Field>
            <Field label="Profession"><select name="job" required defaultValue={e?.job ?? ""} className={wide}><Options list={expertJobs} /></select></Field>
            <Field label="Degree, and what they know best"><input name="skill" required minLength={2} maxLength={120} defaultValue={e?.skill} placeholder="MBBS, child health" className={wide} /></Field>
          </div>
          <PlaceFields p={e} constituencies={d.constituencies} mandal="known" />
        </>
      )}
    </ActForm>
  );
}

const proof: Partial<Record<ExpertJob, string>> = { doctor: "the registration with the state medical or nursing council", lawyer: "the Bar Council card", accounts: "the membership card, or the bank's letter for a retired person" };

function ExpertItem({ e, d }: { e: Expert; d: Experts }) {
  const [mode, setMode] = useState<"" | "edit" | "check">("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><ExpertForm e={e} d={d} done={close} /></li>;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{e.name} <span className="font-normal text-muted">· {expertJobs[e.job]}</span></p>
          <p className="text-[13px] text-muted">{[e.skill, placeOf(e), e.works === "retired" && "Retired"].filter(Boolean).join(" · ")}</p>
          {e.check && <p className="text-[13px] text-muted">Job and degree seen by {e.check.by}, {fmtDate(e.check.at)}</p>}
          {e.ready && <p className={cx("text-[13px]", e.askReady ? "font-medium text-gold-600" : "text-muted")}>Ready for floods and cyclones: said yes on {fmtDay(e.ready)}{e.askReady && ". Ask again"}</p>}
        </div>
        {e.busy > 0 && <Pill tone="grey">{e.busy} question{e.busy === 1 ? "" : "s"}</Pill>}
        {e.ready && <Pill tone={e.askReady ? "gold" : "teal"}>Ready list</Pill>}
        {!e.check && <Pill tone="red">Not checked</Pill>}
        <CallLink mobile={e.mobile}>{e.mobile}</CallLink>
      </div>
      {e.canEdit && mode === "" && (
        <div className={row}>
          {!e.check && <button type="button" onClick={() => setMode("check")} className={cx(btn, secondary)}>Check job and degree</button>}
          {e.check && <ActForm run={readyProExpert} hidden={{ id: e.id, ready: "yes" }} button={e.ready ? "Said yes again today" : "Add to the ready list"} tone="link" ask={`Did you phone ${e.name}, and will they help in a flood or cyclone?`} className={inline} />}
          {e.ready && <ActForm run={readyProExpert} hidden={{ id: e.id, ready: "no" }} button="Take out of the ready list" tone="link" className={inline} />}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
          <ActForm run={deleteProExpert} hidden={{ id: e.id }} button="Remove" tone="link" ask={`Remove ${e.name} and the number for good, also from the questions and Service Days?`} className={inline} />
        </div>
      )}
      {mode === "check" && (
        <div className={panel}>
          <ActForm run={checkProExpert} hidden={{ id: e.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <label className={check}><input type="checkbox" name="seen" required className={box} />I saw proof of the job and the degree{proof[e.job] && `, and ${proof[e.job]}`}.</label>
            <p className="text-[13px] text-muted">Only look at the papers. Do not keep a copy or a photo.</p>
          </ActForm>
        </div>
      )}
    </li>
  );
}

type ExpertShow = "checked" | "ready" | "ask" | "unchecked";
const expertShows: Record<ExpertShow, string> = { checked: "Ready to help", unchecked: "To check", ready: "Flood ready list", ask: "Ask again" };
export function ProfessionalsExperts() {
  const d = useView("admin.proexperts");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<ExpertShow | "">("");
  const [job, setJob] = useState<ExpertJob | "">("");
  const [district, setDistrict] = useState("");
  const fits = (e: Expert, k: ExpertShow | "") => !k || (k === "checked" ? !!e.check : k === "unchecked" ? !e.check : k === "ready" ? !!e.ready : e.askReady);
  const near = d.experts.filter((e) => (!job || e.job === job) && (!district || e.district === district));
  const list = near.filter((e) => fits(e, show));
  const districts = [...new Set(d.experts.map((e) => e.district))].sort();
  return (
    <div className="pb-8">
      <ProHead title="Experts" sub="Doctors, lawyers, teachers, engineers, accountants and others who give time for free. Always ask the expert before you give the phone number to anybody." actions={d.canAdd && !adding && <Add go={() => setAdding(true)}>Add an expert</Add>} />
      {!d.on ? <ProNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatCard label="Ready to help" value={d.experts.filter((e) => e.check).length} hint="job and degree checked" />
            <StatCard label="To check" value={d.experts.filter((e) => !e.check).length} hint="they get no questions yet" />
            <StatCard label="Ready for floods and cyclones" value={d.experts.filter((e) => e.ready).length} hint="asked again every 3 months" />
          </div>
          {adding && <Card title="New expert"><ExpertForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title={`Experts (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(expertShows) as ExpertShow[]).map((k) => ({ key: k, label: expertShows[k], count: near.filter((e) => fits(e, k)).length }))} />}>
            <div className="mb-2 flex flex-wrap gap-2">
              <select value={job} onChange={(e) => setJob(e.target.value as ExpertJob | "")} aria-label="Profession" className={input}><option value="">All professions</option>{Object.entries(expertJobs).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              {districts.length > 1 && <select value={district} onChange={(e) => setDistrict(e.target.value)} aria-label="District" className={input}><option value="">All districts</option>{districts.map((x) => <option key={x}>{x}</option>)}</select>}
            </div>
            {list.length ? <ul className="divide-y divide-line">{list.map((e) => <ExpertItem key={e.id} e={e} d={d} />)}</ul> : <p className="text-sm text-muted">{d.experts.length ? "Nobody here." : "Nobody yet. Add the first professional who agrees."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------- Service Days ---------- */

type Days = ViewData<"admin.prodays">;
type Day = Days["days"][number];

function DayForm({ x, d, done }: { x?: Day; d: Days; done: () => void }) {
  return (
    <ActForm run={saveServiceDay} hidden={x ? { id: x.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Date"><input name="day" type="date" required defaultValue={x?.day} className={wide} /></Field>
        <Field label="Place" hint="Ask the owner first. Not a government school or office"><input name="spot" maxLength={120} defaultValue={x?.spot} placeholder="Community hall near the bus stand" className={wide} /></Field>
      </div>
      <PlaceFields p={x} constituencies={d.constituencies} />
      {d.elections.length > 0 && <label className={cx(check, "rounded-md bg-gold-50 px-4 py-3")}><input type="checkbox" name="legalOk" defaultChecked={!!x?.legalOk} className={box} />Election time is on in {d.elections.map((k) => states[k].en).join(" and ")}. The Legal Wing said yes to this Service Day.</label>}
    </ActForm>
  );
}

function DayItem({ x, d }: { x: Day; d: Days }) {
  const [mode, setMode] = useState<"" | "edit" | "experts" | "end">("");
  const [held, setHeld] = useState("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><DayForm x={x} d={d} done={close} /></li>;
  const planned = x.status === "planned";
  const over = x.day <= d.today;
  const choose = d.experts.filter((e) => e.state === x.state).sort((a, b) => Number(b.district === x.district) - Number(a.district === x.district));
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{x.mandal} mandal <span className="font-normal text-muted">· {fmtDay(x.day)}</span></p>
          <p className="text-[13px] text-muted">{[x.spot, x.village, x.constituency && `${x.constituency} constituency`, x.district].filter(Boolean).join(" · ")}</p>
          <p className="text-[13px]">{x.experts.length ? `Said yes: ${x.experts.map((e) => (e.name ? `${e.name} (${expertJobs[e.job].toLowerCase()})` : expertJobs[e.job])).join(", ")}` : planned && "No expert said yes yet"}</p>
          {x.legalOk && <p className="text-[13px] text-muted">The Legal Wing said yes: written by {x.legalOk.by}, {fmtDate(x.legalOk.at)}</p>}
        </div>
        {planned && !x.doctor && !x.stopped && <Pill tone="red">No doctor yet</Pill>}
        {x.stopped ? <Pill tone="red">Stopped: ask the Legal Wing</Pill> : planned ? (x.day < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={x.day} today={d.today} />) : x.status === "held" ? <Pill tone="teal">{x.came} came, {x.helped} got help</Pill> : <Pill tone="grey">Not held</Pill>}
      </div>
      {mode === "" && (
        <div className={row}>
          {planned && <button type="button" onClick={() => setMode("experts")} className={cx(btn, secondary)}>Experts who said yes</button>}
          {over && <button type="button" onClick={() => { setHeld(x.status === "planned" ? "" : x.status === "held" ? "yes" : "no"); setMode("end"); }} className={planned ? cx(btn, secondary) : textLink}>{planned ? "Write what happened" : "Correct the numbers"}</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
          <ActForm run={deleteServiceDay} hidden={{ id: x.id }} button="Delete" tone="link" ask={`Delete the Service Day of ${x.mandal} mandal?`} className={inline} />
        </div>
      )}
      {mode === "experts" && (
        <div className={panel}>
          <ActForm run={setDayExperts} hidden={{ id: x.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <p className="text-sm">Phone them first. Tick only those who said yes to {fmtDay(x.day)}.</p>
            {choose.length ? <div className="grid gap-2 md:grid-cols-2">{choose.map((e) => <label key={e.id} className={check}><input type="checkbox" name="expert" value={e.id} defaultChecked={x.experts.some((y) => y.id === e.id)} className={box} /><span>{e.name}, {expertJobs[e.job].toLowerCase()}<span className="block text-[13px] text-muted">{e.district} · {e.mobile}</span></span></label>)}</div> : <p className="text-sm text-muted">No expert with a checked job and degree here yet. Add them in Experts.</p>}
          </ActForm>
        </div>
      )}
      {mode === "end" && (
        <div className={panel}>
          <ActForm run={endServiceDay} hidden={{ id: x.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Was it held?"><select name="held" required value={held} onChange={(e) => setHeld(e.target.value)} className={wide}><Options list={{ yes: "Yes", no: "No" }} /></select></Field>
              {held === "yes" && <Field label="How many came"><input name="came" type="number" inputMode="numeric" required min={0} max={99999} defaultValue={x.came} className={wide} /></Field>}
              {held === "yes" && <Field label="How many got help"><input name="helped" type="number" inputMode="numeric" required min={0} max={99999} defaultValue={x.helped} className={wide} /></Field>}
            </div>
            <p className="text-[13px] text-muted">Only numbers. Tear up any list of names, illnesses or tokens from the day.</p>
          </ActForm>
        </div>
      )}
    </li>
  );
}

type DayShow = Day["status"];
const dayShows: Record<DayShow, string> = { planned: "Planned", held: "Held", missed: "Not held" };
export function ProfessionalsDays() {
  const d = useView("admin.prodays");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<DayShow | "">("planned");
  const list = d.days.filter((x) => !show || x.status === show);
  return (
    <div className="pb-8">
      <ProHead title="Service Days" sub="One free day in each mandal every month, with a doctor, a lawyer, a teacher, an engineer and an accountant if possible." actions={d.on && !adding && <Add go={() => setAdding(true)}>Plan a Service Day</Add>} />
      {!d.on ? <ProNotOn /> : (
        <div className="space-y-6">
          {d.elections.length > 0 && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>Election time is on in {d.elections.map((k) => states[k].en).join(" and ")}.</b> No Service Day is held there unless the Legal Wing says yes to that day.</p>}
          {adding && <Card title="New Service Day"><DayForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title="Rules of the day">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>Everything is free. Nobody is asked for money, a vote or a membership.</li>
              <li>We keep no list of the people who come, and never an illness, a report or a debt. Only how many came.</li>
              <li>Doctors explain and send people to the right hospital. For free health camps, ask the district health office about permission first.</li>
              <li>Ask a lawyer before a doctor&rsquo;s photo goes on a poster: new medical council guidelines of October 2026 stop doctors from using photos for publicity.</li>
            </ul>
          </Card>
          <Card title={`Service Days (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(dayShows) as DayShow[]).map((k) => ({ key: k, label: dayShows[k], count: d.days.filter((x) => x.status === k).length }))} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((x) => <DayItem key={x.id} x={x} d={d} />)}</ul> : <p className="text-sm text-muted">{d.days.length ? "None here." : "None yet. Plan the first one."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
