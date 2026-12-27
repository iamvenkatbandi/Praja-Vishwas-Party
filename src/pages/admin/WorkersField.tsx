import { useState } from "react";
import { deleteCardCamp, endCardCamp, saveCardCamp, setCampCards, tellCampWorkers } from "@/actions";
import { useView } from "@/lib/api";
import { cardKinds, type CardKind } from "@/lib/workers";
import { monthName } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field, StatusFilter } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, DayPill, Pill } from "./legalParts";
import { Add, Cancel, Options, PlaceFields, box, check, textLink, wide } from "./wingParts";
import { WorkersHead, WorkersNotOn, stateNames } from "./workersParts";
import { Card, StatCard, btn, cx, fmtDate, secondary } from "./ui";

/* Card camps: a day on which workers get help with a government card. Only numbers are kept. */

type Camps = ViewData<"admin.workerscamps">;
type Camp = Camps["camps"][number];
const inline = "flex flex-wrap items-center gap-2";
const panel = "mt-4 rounded-lg border border-line p-4";
const Num = ({ name, label, value, hint }: { name: string; label: string; value?: number; hint?: string }) => <Field label={label} hint={hint}><input name={name} type="number" inputMode="numeric" required min={0} max={99999} defaultValue={value} className={wide} /></Field>;

function CampForm({ x, d, done }: { x?: Camp; d: Camps; done: () => void }) {
  return (
    <ActForm run={saveCardCamp} hidden={x ? { id: x.id } : {}} button="Save" keep onDone={done} className="space-y-4" extra={<Cancel go={done} />}>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Date"><input name="day" type="date" required defaultValue={x?.day} className={wide} /></Field>
        <Field label="Place" hint="Ask the owner first. Not a government office"><input name="spot" required maxLength={120} defaultValue={x?.spot} placeholder="Tenali labour adda" className={wide} /></Field>
        <Field label="Helpers"><input name="helpers" type="number" inputMode="numeric" min={0} max={999} defaultValue={x?.helpers} className={wide} /></Field>
      </div>
      <fieldset><legend className="text-sm font-semibold">For which card?</legend><div className="mt-2 flex flex-wrap gap-5">{(Object.keys(cardKinds) as CardKind[]).map((k) => <label key={k} className={check}><input type="checkbox" name="cards" value={k} defaultChecked={x?.cards.includes(k)} className={box} />{cardKinds[k]}</label>)}</div></fieldset>
      <PlaceFields p={x} constituencies={d.constituencies} mandal="known" />
      <label className={check}><input type="checkbox" name="office" defaultChecked={!!x?.office} className={box} />The labour office knows about this camp.</label>
      {d.elections.length > 0 && <label className={cx(check, "rounded-md bg-gold-50 px-4 py-3")}><input type="checkbox" name="legalOk" defaultChecked={!!x?.legalOk} className={box} />Election time is on in {stateNames(d.elections)}. The Legal Wing said yes to this camp.</label>}
    </ActForm>
  );
}

function CampItem({ x, d }: { x: Camp; d: Camps }) {
  const [mode, setMode] = useState<"" | "edit" | "end" | "cards">("");
  const [held, setHeld] = useState("");
  const close = () => setMode("");
  if (mode === "edit") return <li className="py-4"><CampForm x={x} d={d} done={close} /></li>;
  const planned = x.status === "planned";
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-52 flex-1">
          <p className="font-semibold">{x.spot} <span className="font-normal text-muted">· {fmtDay(x.day)}</span></p>
          <p className="text-[13px] text-muted">{[x.cards.map((k) => cardKinds[k]).join(" and "), x.mandal && `${x.mandal} mandal`, x.constituency && `${x.constituency} constituency`, x.district, x.helpers && `${x.helpers} helper${x.helpers === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</p>
          {x.status === "held" && <p className="text-[13px]">{x.came} came, {x.sent} applications sent, <b>{x.cardsGot} cards came</b></p>}
          {x.ends && <p className="text-[13px] text-muted">These cards end in {monthName(x.ends)}{x.told && `. The workers were told on ${fmtDate(x.told.at)}`}</p>}
          {x.legalOk && <p className="text-[13px] text-muted">The Legal Wing said yes: written by {x.legalOk.by}, {fmtDate(x.legalOk.at)}</p>}
        </div>
        {planned && <Pill tone={x.office ? "teal" : "gold"}>{x.office ? "Labour office is told" : "Tell the labour office"}</Pill>}
        {!!x.back && <Pill tone="gold">{x.back} to send again</Pill>}
        {x.ending && <Pill tone="red">Remind the workers</Pill>}
        {x.stopped ? <Pill tone="red">Stopped: ask the Legal Wing</Pill> : planned ? (x.day < d.today ? <Pill tone="gold">Write what happened</Pill> : <DayPill day={x.day} today={d.today} />) : <Pill tone={x.status === "held" ? "teal" : "grey"}>{x.status === "held" ? "Held" : "Not held"}</Pill>}
      </div>
      {mode === "" && (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          {x.status === "held" && <button type="button" onClick={() => setMode("cards")} className={cx(btn, secondary)}>Write how many cards came</button>}
          {x.ending && <ActForm run={tellCampWorkers} hidden={{ id: x.id }} button="The workers were told" tone="secondary" ask="Did you phone the group leaders, and did they tell the workers that these cards end?" className={inline} />}
          {x.day <= d.today && <button type="button" onClick={() => { setHeld(planned ? "" : x.status === "held" ? "yes" : "no"); setMode("end"); }} className={planned ? cx(btn, secondary) : textLink}>{planned ? "Write what happened" : "Correct the numbers"}</button>}
          <button type="button" onClick={() => setMode("edit")} className={textLink}>Change</button>
          <ActForm run={deleteCardCamp} hidden={{ id: x.id }} button="Delete" tone="link" ask={`Delete the camp at ${x.spot}, with its numbers?`} className={inline} />
        </div>
      )}
      {mode === "end" && (
        <div className={panel}>
          <ActForm run={endCardCamp} hidden={{ id: x.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Was it held?"><select name="held" required value={held} onChange={(e) => setHeld(e.target.value)} className={wide}><Options list={{ yes: "Yes", no: "No" }} /></select></Field>
              {held === "yes" && <Num name="came" label="How many workers came" value={x.came} />}
              {held === "yes" && <Num name="sent" label="How many applications were sent" value={x.sent} />}
            </div>
            <p className="text-[13px] text-muted">Only numbers. Tear up any list of names or copies of papers from the day.</p>
          </ActForm>
        </div>
      )}
      {mode === "cards" && (
        <div className={panel}>
          <ActForm run={setCampCards} hidden={{ id: x.id }} button="Save" keep onDone={close} extra={<Cancel go={close} />}>
            <div className="grid gap-3 sm:grid-cols-3">
              <Num name="got" label="Cards that came so far" value={x.cardsGot} hint={`Of ${x.sent} applications`} />
              <Num name="back" label="Applications that came back" value={x.back ?? 0} hint="For example, the photo was not clear" />
              <Field label="The cards end in" hint="Read it on a card. Leave it empty if there is no end date"><input name="ends" type="month" defaultValue={x.ends} placeholder="2027-12" className={wide} /></Field>
            </div>
          </ActForm>
        </div>
      )}
    </li>
  );
}

type Show = Camp["status"] | "todo";
const shows: Record<Show, string> = { planned: "Planned", todo: "To follow up", held: "Held", missed: "Not held" };
const fits = (x: Camp, k: Show | "") => !k || (k === "todo" ? !!x.back || x.ending : x.status === k);
export function WorkersCamps() {
  const d = useView("admin.workerscamps");
  const [adding, setAdding] = useState(false);
  const [show, setShow] = useState<Show | "">("");
  const list = d.camps.filter((x) => fits(x, show));
  const total = (n: (x: Camp) => number | undefined) => d.camps.reduce((sum, x) => sum + (n(x) ?? 0), 0);
  return (
    <div className="pb-8">
      <WorkersHead title="Card camps" sub="Help days for the e-Shram card and the building worker card, with the labour office. The worker keeps every paper." actions={d.on && !adding && <Add go={() => setAdding(true)}>Plan a card camp</Add>} />
      {!d.on ? <WorkersNotOn /> : (
        <div className="space-y-6">
          {d.elections.length > 0 && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900"><b>Election time is on in {stateNames(d.elections)}.</b> No card camp is held there unless the Legal Wing says yes to that day.</p>}
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Applications sent" value={total((x) => x.sent)} />
            <StatCard label="Cards that came" value={total((x) => x.cardsGot)} />
            <StatCard label="To send again" value={total((x) => x.back)} />
            <StatCard label="Cards that end soon" value={total((x) => (x.ending ? x.cardsGot : 0))} hint="this month or next month" />
          </div>
          {adding && <Card title="New card camp"><CampForm d={d} done={() => setAdding(false)} /></Card>}
          <Card title="Rules of the camp">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>The government gives the card. We help to fill in the form, for free, and promise nothing.</li>
              <li>The worker types the Aadhaar number and the code on the government&rsquo;s page. We never write them down, and keep no copy, photo or original.</li>
              <li>We keep no list of the people who come. Nobody is asked for a vote, a membership or money.</li>
              <li>Building workers renew their card at the labour office. Ask there how long it is good for, because the two states differ.</li>
            </ul>
          </Card>
          <Card title={`Card camps (${list.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(shows) as Show[]).map((k) => ({ key: k, label: shows[k], count: d.camps.filter((x) => fits(x, k)).length }))} />}>
            {list.length ? <ul className="-my-4 divide-y divide-line">{list.map((x) => <CampItem key={x.id} x={x} d={d} />)}</ul> : <p className="text-sm text-muted">{d.camps.length ? "None here." : "None yet. Plan the first one."}</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
