import { useState } from "react";
import { deleteHelpDay, deleteReminder, endHelpDay, saveHelpDay, saveReminder, tellShops } from "@/actions";
import { useView } from "@/lib/api";
import { reminderKinds, tradersField } from "@/lib/traders";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, DayPill, Pill } from "./legalParts";
import { CaseList } from "./TradersDesk";
import { stateNames } from "./tradersParts";
import { Cancel, Options, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { Card, btn, cx, fmtDate, secondary } from "./ui";

/* Papers and loans: the files of single owners, reminders for many shops at once, and the monthly free help day. */

type Papers = ViewData<"admin.traderspapers">;
type Reminder = Papers["reminders"][number];
type Day = Papers["days"][number];
const inline = "flex flex-wrap items-center gap-2";
const Num = ({ name, label, value, min = 0 }: { name: string; label: string; value?: number; min?: number }) => <Field label={label}><input name={name} type="number" inputMode="numeric" required min={min} max={99999} defaultValue={value} className={wide} /></Field>;

/* ---------- reminders ---------- */

function ReminderForm({ x, d, done }: { x?: Reminder; d: Papers; done: () => void }) {
  return (
    <ActForm run={saveReminder} hidden={x ? { id: x.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-4">
        <Field label="Which paper"><select name="kind" required defaultValue={x?.kind ?? ""} className={wide}><Options list={reminderKinds} /></select></Field>
        <Field label="Last day"><input name="due" type="date" required min={d.today} defaultValue={x?.due} className={wide} /></Field>
        <Num name="shops" label="How many shops" value={x?.shops} min={1} />
        <Field label="Street or group"><input name="spot" required maxLength={120} defaultValue={x?.spot} placeholder="Small hotels, Tenali main road" className={wide} /></Field>
      </div>
      <PlaceFields p={x} constituencies={d.constituencies} mandal="known" />
    </ActForm>
  );
}

function ReminderItem({ x, d }: { x: Reminder; d: Papers }) {
  const [edit, setEdit] = useState(false);
  if (edit) return <li className="py-4"><ReminderForm x={x} d={d} done={() => setEdit(false)} /></li>;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{reminderKinds[x.kind]} <span className="font-normal text-muted">· last day {fmtDay(x.due)}</span></p>
          <p className="text-[13px] text-muted">{[`${x.shops} shop${x.shops === 1 ? "" : "s"}`, x.spot, x.mandal && `${x.mandal} mandal`, x.district].filter(Boolean).join(" · ")}</p>
        </div>
        {x.told ? <Pill tone="teal">Told on {fmtDate(x.told.at)}</Pill> : <>{x.now && <Pill tone="gold">Remind</Pill>}<DayPill day={x.due} today={d.today} /></>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {x.now && <ActForm run={tellShops} hidden={{ id: x.id }} button="The shops were told" tone="secondary" ask="Did you phone the group leader, and were all these shops told about the last day?" className={inline} />}
        <button type="button" onClick={() => setEdit(true)} className={textLink}>Change</button>
        <ActForm run={deleteReminder} hidden={{ id: x.id }} button="Delete" tone="link" ask="Delete this reminder?" className={inline} />
      </div>
    </li>
  );
}

/* ---------- help days ---------- */

function DayForm({ x, d, done }: { x?: Day; d: Papers; done: () => void }) {
  return (
    <ActForm run={saveHelpDay} hidden={x ? { id: x.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Date"><input name="day" type="date" required defaultValue={x?.day} className={wide} /></Field>
        <Field label="Place" hint="Not a government office"><input name="spot" required maxLength={120} defaultValue={x?.spot} placeholder="Community hall, Tenali" className={wide} /></Field>
      </div>
      <PlaceFields p={x} constituencies={d.constituencies} mandal="known" />
      <label className={check}><input type="checkbox" name="expert" defaultChecked={!!x?.expert} className={box} />An accountant said yes to this day. The Professionals Wing can find one.</label>
      {d.elections.length > 0 && <label className={cx(check, "rounded-md bg-gold-50 px-4 py-3")}><input type="checkbox" name="legalOk" defaultChecked={!!x?.legalOk} className={box} />Election time is on in {stateNames(d.elections)}. The Legal Wing said yes to this day.</label>}
    </ActForm>
  );
}

function DayItem({ x, d }: { x: Day; d: Papers }) {
  const [mode, setMode] = useState<"" | "edit" | "end">("");
  const [held, setHeld] = useState("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><DayForm x={x} d={d} done={close} /></li>;
  const planned = x.status === "planned";
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{x.spot} <span className="font-normal text-muted">· {fmtDay(x.day)}</span></p>
          <p className="text-[13px] text-muted">{[x.mandal && `${x.mandal} mandal`, x.constituency && `${x.constituency} constituency`, x.district].filter(Boolean).join(" · ")}</p>
          {x.status === "held" && <p className="text-[13px]">{x.came} came, <b>{x.ready} files made ready</b></p>}
          {x.legalOk && <p className="text-[13px] text-muted">The Legal Wing said yes: written by {x.legalOk.by}, {fmtDate(x.legalOk.at)}</p>}
        </div>
        {planned && <Pill tone={x.expert ? "teal" : "gold"}>{x.expert ? "An accountant comes" : "Find an accountant"}</Pill>}
        {x.stopped ? <Pill tone="red">Stopped: ask the Legal Wing</Pill> : planned ? (x.day < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={x.day} today={d.today} />) : <Pill tone={x.status === "held" ? "teal" : "grey"}>{x.status === "held" ? "Held" : "Not held"}</Pill>}
      </div>
      {mode === "end" ? (
        <ActForm run={endHelpDay} hidden={{ id: x.id }} button="Save" keep onDone={close} className="mt-4 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Was it held?"><select name="held" required value={held} onChange={(e) => setHeld(e.target.value)} className={wide}><Options list={{ yes: "Yes", no: "No" }} /></select></Field>
            {held === "yes" && <Num name="came" label="How many owners came" value={x.came} />}
            {held === "yes" && <Num name="ready" label="How many files were made ready" value={x.ready} />}
          </div>
          <p className="text-[13px] text-muted">Only numbers. Tear up any list of names or copies of papers from the day.</p>
        </ActForm>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {x.day <= d.today && <button type="button" onClick={() => { setHeld(planned ? "" : x.status === "held" ? "yes" : "no"); setMode("end"); }} className={planned ? cx(btn, secondary) : textLink}>{planned ? "Write what happened" : "Correct the numbers"}</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
          <ActForm run={deleteHelpDay} hidden={{ id: x.id }} button="Delete" tone="link" ask={`Delete the help day at ${x.spot}, with its numbers?`} className={inline} />
        </div>
      )}
    </li>
  );
}

function FieldPart() {
  const d = useView("admin.traderspapers");
  const [adding, setAdding] = useState<"" | "reminder" | "day">("");
  const add = (k: "reminder" | "day", text: string) => adding !== k && <button type="button" onClick={() => setAdding(k)} className={textLink}>{text}</button>;
  return (
    <>
      <Card title={`Reminders for many shops (${d.reminders.length})`} actions={add("reminder", "Add a reminder")}>
        {adding === "reminder" && <div className="mb-4 border-b border-line pb-4"><ReminderForm d={d} done={() => setAdding("")} /></div>}
        {d.reminders.length ? <ul className="-my-4 divide-y divide-line">{d.reminders.map((x) => <ReminderItem key={x.id} x={x} d={d} />)}</ul> : <p className="text-sm text-muted">None yet. Write how many shops of a street have a paper with the same last day. Never which shops.</p>}
      </Card>
      <Card title={`Free help days (${d.days.length})`} actions={add("day", "Plan a help day")}>
        <p className="mb-3 text-[13px] text-muted">One a month in each district, with an accountant. Everybody is welcome, member or not. The owner keeps every paper, and types every password and code alone.</p>
        {d.elections.length > 0 && <p className="mb-3 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>Election time is on in {stateNames(d.elections)}.</b> No help day is held there unless the Legal Wing says yes to that day.</p>}
        {adding === "day" && <div className="mb-4 border-b border-line pb-4"><DayForm d={d} done={() => setAdding("")} /></div>}
        {d.days.length ? <ul className="-my-4 divide-y divide-line">{d.days.map((x) => <DayItem key={x.id} x={x} d={d} />)}</ul> : <p className="text-sm text-muted">None yet. Plan the first one.</p>}
      </Card>
    </>
  );
}

export function TradersPapers() {
  const { me } = useView("admin.panel");
  return <CaseList title="Papers and loans" sub="Licence, tax, registration and loan files, each with its last day. We help to fill in and never decide, promise or pay." kind="papers">{tradersField(me) && <FieldPart />}</CaseList>;
}
