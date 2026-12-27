import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { FileText, Lock } from "lucide-react";
import Link from "@/components/Link";
import { addFarmCase, addFarmFile, addFarmLine, answerFarmCase, closeFarmCase, editFarmCase, eraseFarmPerson, giveFarmCase, markFarmDamage, removeFarmFile, reopenFarmCase } from "@/actions";
import { useView } from "@/lib/api";
import { damageCauses, damageClocks, damageSteps, farmTypes, farmerKinds, helpTypes, insuredKinds, pausedTypes, type CropDamage, type FarmCase, type FarmType, type Insured } from "@/lib/farmers";
import { dayIST, localIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { agreeLine, answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { HoursLeft } from "./FarmersDesk";
import { FARMERS, FarmersHead, FarmersNotOn, PlaceFields, placeOf, wide } from "./farmersParts";
import { ActForm, CallLink, DayPill, Pill, useNow } from "./legalParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

type Data = ViewData<"admin.farmercase">;
const NEVER = "Never ask or write the caste, the vote, the Aadhaar number or the bank account number.";
const check = "flex items-start gap-2 text-sm";
const box = "mt-0.5 size-4 shrink-0 accent-teal-700";

function DamageFields({ d, state }: { d?: CropDamage; state?: string }) {
  const [insured, setInsured] = useState<Insured | "">(d?.insured ?? "");
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">Is the crop insured? Ask this first.</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {([["yes", "Yes, insured"], ["no", "No"], ["ask", "The farmer does not know"]] as const).map(([k, label]) => (
            <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", insured === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
              <input type="radio" name="insured" value={k} required checked={insured === k} onChange={() => setInsured(k)} className="accent-teal-700" />{label}
            </label>
          ))}
        </div>
        {insured === "yes" && <p className="mt-2 rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">Tell the farmer now: report the loss on 14447 or in the Crop Insurance app within 72 hours of the damage.</p>}
        {insured === "ask" && <p className="mt-2 rounded-md bg-gold-50 px-4 py-3 text-sm">Ask the farmer to look for the insurance paper, or to ask on 14447 today. The 72 hours are already running.</p>}
        {state !== "AP" && <p className="mt-2 text-[13px] text-muted">In Telangana, news reports of December 2026 say that crop insurance is planned to start again from the next Kharif season. Check it before you tell a farmer that a crop is insured.</p>}
      </fieldset>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Crop"><input name="crop" required maxLength={60} defaultValue={d?.crop} placeholder="Paddy" className={wide} /></Field>
        <Field label="Acres, if known"><input name="acres" type="number" min={0.1} max={999} step={0.1} defaultValue={d?.acres} className={wide} /></Field>
        <Field label="What damaged it"><select name="cause" required defaultValue={d?.cause ?? ""} className={wide}><option value="" disabled>Choose</option>{damageCauses.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="When the damage happened" hint="The 24 and 72 hours count from here"><input name="damageAt" type="datetime-local" required defaultValue={d?.at && localIST(d.at)} max={localIST()} className={wide} /></Field>
      </div>
    </>
  );
}

const Words = ({ c, type }: { c?: Pick<FarmCase, "title" | "summary" | "farmer">; type: FarmType }) => (
  <>
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="The problem, in a few words" hint="Without names, because it shows in lists"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={type === "damage" ? "Rain damage, paddy, 2 acres" : type === "payment" ? "Paddy money late by 12 days" : ""} className={wide} /></Field>
      <Field label="The person is a" hint="So that tenants and workers are not missed"><select name="farmer" required defaultValue={c?.farmer ?? ""} className={wide}><option value="" disabled>Choose</option>{Object.entries(farmerKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
    </div>
    <Field label="Short details" hint={NEVER}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

export function FarmersNew() {
  const d = useView("admin.farmersdesk");
  const { me: u } = useView("admin.panel");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const familyOnly = u.role === "farmers_family";
  const asked = params.get("type") ?? "";
  const [type, setType] = useState<FarmType | "">(familyOnly ? "family" : asked in farmTypes ? (asked as FarmType) : "");
  const [saved, setSaved] = useState(false);
  const stop = d.elections.filter((e) => e.on).map((e) => states[e.state].en);
  return (
    <div className="pb-8">
      <FarmersHead title={type === "damage" ? "New crop damage" : type === "family" ? "New family record" : "New help call"} sub="Write it down while the person is on the phone." actions={<Link href={FARMERS} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <FarmersNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new calls.</p></Card> : saved ? (
        <Card className="max-w-3xl"><p className="text-sm font-semibold">Saved. The Family Support Team will call the family.</p><p className="mt-1 text-sm text-muted">The record is closed now, also for you. Phone the family support in-charge too: the control room cannot ring anyone.</p><button type="button" onClick={() => { setSaved(false); setType(""); }} className={cx(btn, secondary, "mt-4")}>Write down another call</button></Card>
      ) : (
        <Card className="max-w-4xl">
          <ActForm run={addFarmCase} button="Save the call" keep onDone={(r) => (r.id ? navigate(`${FARMERS}/problems/${r.id}`) : setSaved(true))} className="space-y-5">
            <Field label="What is it about?" hint="Pensions, roads and other public problems go to the Grievance desk: ask the person to use Report a problem on the website.">
              <select name="type" required value={type} onChange={(e) => setType(e.target.value as FarmType)} className={cx(wide, "md:w-1/2")}>
                <option value="" disabled>Choose</option>
                {!familyOnly && <option value="damage">{farmTypes.damage}</option>}
                {!familyOnly && helpTypes.map((k) => <option key={k} value={k}>{farmTypes[k]}</option>)}
                <option value="family">{farmTypes.family} (closed record)</option>
              </select>
            </Field>
            {type !== "" && pausedTypes.includes(type) && stop.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stop.join(" and ")}. No names are taken there for this problem. Tell the person which office to go to.</p>}
            {type === "family" && <FamilyHelp />}
            {type !== "" && (
              <>
                {type === "damage" && <DamageFields />}
                <div className="space-y-3 rounded-lg border border-gold-500 bg-gold-50 p-4">
                  <p className="text-sm font-semibold">Read this aloud before you write the name</p>
                  <p lang="te" className="text-[15px]">{agreeLine.te}</p>
                  <p className="text-sm text-muted">{agreeLine.en}</p>
                  <label className={check}><input type="checkbox" name="agreed" required className={box} />The person agreed.</label>
                  <label className={check}><input type="checkbox" name="adult" required className={box} />The person is 18 or older. For anyone younger, write down a parent instead.</label>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Name"><input name="name" required maxLength={100} autoComplete="off" className={wide} /></Field>
                  <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} autoComplete="off" className={wide} /></Field>
                </div>
                <PlaceFields constituencies={d.constituencies} />
                <Words type={type} />
              </>
            )}
          </ActForm>
        </Card>
      )}
    </div>
  );
}

const FamilyHelp = () => (
  <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-900">
    If somebody may harm themselves, stay on the phone, ask a person near them to stay with them, and call <a href="tel:112" className="font-bold underline">112</a>. Tele MANAS gives free help for the mind day and night: <a href="tel:14416" className="font-bold underline">14416</a>. The wing never replaces a doctor or the police.
  </p>
);

function Steps({ list, at }: { list: { label: string; note?: string }[]; at: number }) {
  return (
    <ol className={cx("mb-6 grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3", list.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-6")}>
      {list.map((s, i) => <li key={s.label} aria-current={i === at ? "step" : undefined} className={cx("border-t-4 pt-1.5 text-[13px]", i < at ? "border-green-600 text-ink" : i === at ? "border-gold-500 font-semibold text-ink" : "border-line text-muted")}>{i + 1}. {s.label}{s.note && <span className="block font-normal text-muted">{s.note}</span>}</li>)}
    </ol>
  );
}

/** The steps of a damaged field can be done out of order, so each has its own colour. */
function DamageSteps({ c }: { c: Data["c"] }) {
  const list = damageSteps({ createdAt: c.createdAt, damage: c.damage, answeredAt: c.answer?.at });
  const next = list.findIndex((s) => !s.at);
  const due = damageClocks(c.damage);
  return (
    <ol className={cx("mb-6 grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3", list.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-6")}>
      {list.map((s, i) => {
        const k = due.find((x) => (x.key === "visited" ? "Field visited" : "Loss reported") === s.label);
        return (
          <li key={s.label} className={cx("border-t-4 pt-1.5 text-[13px]", s.at ? "border-green-600 text-ink" : i === next ? "border-gold-500 font-semibold text-ink" : "border-line text-muted")}>
            {i + 1}. {s.label}<span className="block font-normal text-muted">{s.at ? fmtDate(s.at) : k?.due ? `By ${fmtDate(k.due)}` : "Not yet"}</span>
          </li>
        );
      })}
    </ol>
  );
}

const Line = ({ label, name, mobile, note }: { label: string; name?: string; mobile?: string; note?: string }) => (
  <div className="border-b border-line py-2.5 last:border-0">
    <p className="text-[13px] text-muted">{label}</p>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><p className="text-sm font-semibold">{name || "Nobody yet"}</p><CallLink mobile={mobile}>{mobile}</CallLink></div>
    {note && <p className="text-[13px] text-muted">{note}</p>}
  </div>
);

const MARKS = [["visited", "visitedAt", "The field was visited"], ["reported", "reportedAt", "The farmer reported the loss"], ["survey", "surveyAt", "The officer looked at the field"]] as const;

/** One problem, from the call to the answer. What is shown depends on the person: see farmAccess in src/lib/farmers.ts. */
export function FarmersCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.farmercase", { id });
  const { c, full, manage } = d;
  const [edit, setEdit] = useState(false);
  const hidden = { id: c.id };
  const open = wingOpen(c);
  const today = dayIST(now);
  const back = c.type === "damage" ? "damage" : c.type === "family" ? "family" : "calls";
  const x = c.damage;
  const toMark = x ? MARKS.filter(([k, f]) => !x[f] && !(k === "reported" && x.insured === "no")) : [];
  return (
    <div className="pb-8">
      <FarmersHead eyebrow={c.caseNo} title={c.title} sub={[farmTypes[c.type], placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<><Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={`${FARMERS}/${back}`} className={cx(btn, secondary)}>Back to the list</Link></>} />
      {c.type === "damage" ? <DamageSteps c={c} /> : <Steps list={steps.map((label) => ({ label }))} at={stepOf({ status: c.status, answered: !!c.answer })} />}
      <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
        <HoursLeft c={{ ...c, answered: !!c.answer }} now={now} />
        {x && <Pill tone={x.insured === "yes" ? "teal" : x.insured === "ask" ? "gold" : "grey"}>{insuredKinds[x.insured]}</Pill>}
        {!c.erasedAt && <Pill tone="grey">{farmerKinds[c.farmer]}</Pill>}
        {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
        {c.type === "family" && <Pill tone="grey"><Lock className="mr-1 size-3.5 self-center" />Closed record</Pill>}
      </div>
      {c.type === "family" && open && <div className="mb-6"><FamilyHelp /></div>}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          {open && x && toMark.length > 0 && (
            <Card title="Mark a step as done">
              <ActForm key={toMark[0][0]} run={markFarmDamage} hidden={hidden} button="Save" tone={d.urgent ? "primary" : "secondary"}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Step"><select name="mark" required defaultValue={toMark[0][0]} className={wide}>{toMark.map(([k, , label]) => <option key={k} value={k}>{label}</option>)}</select></Field>
                  <Field label="When"><input name="at" type="datetime-local" required defaultValue={localIST()} className={wide} /></Field>
                </div>
              </ActForm>
              {x.insured !== "no" && !x.reportedAt && <p className="mt-3 text-[13px] text-muted">The farmer reports the loss, on <a href="tel:14447" className="font-semibold text-teal-700 underline">14447</a> or in the Crop Insurance app. We help. We never promise that money will come.</p>}
            </Card>
          )}

          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className="text-[13px] font-semibold text-teal-700 underline">Correct</button>}>
            {edit && open ? (
              <ActForm run={editFarmCase} hidden={hidden} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<button type="button" onClick={() => setEdit(false)} className={cx(btn, secondary)}>Cancel</button>}>
                {c.type === "damage" && <DamageFields d={x} state={c.state} />}
                <PlaceFields p={c} constituencies={d.constituencies} />
                <Words c={c} type={c.type} />
              </ActForm>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                {x && <div><dt className="text-muted">Crop</dt><dd className="font-semibold">{[x.crop || "Not written yet", x.acres && `${x.acres} acre${x.acres === 1 ? "" : "s"}`].filter(Boolean).join(", ")}</dd></div>}
                {x && <div><dt className="text-muted">Damage</dt><dd className="font-semibold">{[x.cause || "Not written yet", x.at && fmtDate(x.at)].filter(Boolean).join(", ")}</dd></div>}
                <div className="sm:col-span-2"><dt className="text-muted">Short details</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                {c.ticketNo && <div><dt className="text-muted">Ticket of the Grievance desk</dt><dd className="font-semibold">{c.ticketNo}</dd></div>}
                {c.answer && <div className="sm:col-span-2"><dt className="text-muted">Answer: {answerKinds[c.answer.kind]}</dt><dd className="whitespace-pre-line font-semibold">{c.answer.text || "Removed"}</dd></div>}
              </dl>
            )}
          </Card>

          <Card title="Diary">
            {open && (
              <ActForm run={addFarmLine} hidden={hidden} button="Add to the diary" className="mb-5 space-y-3">
                <Field label="What was done" hint={NEVER}><textarea name="text" required rows={2} maxLength={1000} className={wide} /></Field>
                <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                  <Field label="Next date"><input name="nextDate" type="date" min={today} className={wide} /></Field>
                  <Field label="What happens that day"><input name="nextWhat" maxLength={160} placeholder="Go to the office with the farmer" className={wide} /></Field>
                </div>
              </ActForm>
            )}
            <ol className="space-y-3">{c.diary.map((n) => <li key={n.id} className="border-l-2 border-teal-100 pl-4"><p className="text-[13px] text-muted">{fmtDate(n.at)} · {n.by}</p><p className="whitespace-pre-line text-sm">{n.text}</p></li>)}</ol>
            <p className="mt-4 text-[13px] text-muted">Lines cannot be changed. To correct one, add a new line.</p>
          </Card>

          <Card title={`Photos and papers (${d.fileCount})`}>
            {!full && <p className="text-sm text-muted">Only the people working on it can open the files.</p>}
            {d.files.length > 0 && (
              <ul className="mb-5 divide-y divide-line">
                {d.files.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-3 py-3">
                    <FileText className="size-5 shrink-0 text-teal-700" />
                    <div className="min-w-48 flex-1">
                      <a href={`/api/admin/farmers-files/${c.id}/${f.id}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-teal-800 underline">{f.title}</a>
                      <p className="text-[13px] text-muted">Added by {f.by}, {fmtDate(f.at)}</p>
                    </div>
                    {manage && open && <ActForm run={removeFarmFile} hidden={{ ...hidden, file: f.id }} button="Remove" tone="link" ask={`Remove "${f.title}" for good?`} className="flex items-center gap-2" />}
                  </li>
                ))}
              </ul>
            )}
            {full && open ? (
              <ActForm run={addFarmFile} hidden={hidden} button="Add the file" tone="secondary">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="What it is"><input name="title" required maxLength={120} placeholder={x ? "Field from the road side" : "Letter to the officer"} className={wide} /></Field>
                  <Field label="Photo or PDF" hint="At most 4 MB. No Aadhaar card and no bank book"><input name="file" type="file" required accept="image/jpeg,image/png,application/pdf" className={wide} /></Field>
                </div>
              </ActForm>
            ) : full && d.files.length === 0 && <p className="text-sm text-muted">No files.</p>}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          {open && (
            <Card title="Next date" actions={c.nextDate && <DayPill day={c.nextDate} today={today} />}>
              <p className="font-display text-lg font-semibold">{c.nextDate ? fmtDay(c.nextDate) : "Not set"}</p>
              {c.nextWhat && <p className="text-sm text-muted">{c.nextWhat}</p>}
              <p className="mt-2 text-[13px] text-muted">To change it, add a line to the diary.</p>
            </Card>
          )}
          <Card title="People">
            {c.erasedAt ? <p className="text-sm">The person&rsquo;s details were removed on {fmtDate(c.erasedAt)}.</p> : <Line label={farmerKinds[c.farmer]} name={c.name} mobile={c.mobile} note={`Agreed on ${fmtDate(c.agreedAt)} that we keep the name and number.`} />}
            <Line label="Has the work" name={d.holder && `${d.holder.name}${d.holder.active ? "" : " (login suspended)"}`} mobile={d.holder?.mobile} />
            {c.localName && <Line label="Local leader who goes there" name={c.localName} mobile={c.localMobile} />}
          </Card>
          {open && !c.answer && (
            <Card title={c.status === "new" ? "Give the work" : "Change who has the work"}>
              <ActForm key={`${d.holder?.id}-${c.localName}`} run={giveFarmCase} hidden={hidden} button="Save" keep tone={c.status === "new" ? "primary" : "secondary"}>
                <Field label="Person with a login" hint={d.staff.length ? undefined : "Nobody of this area has a login yet. Write the local leader below."}><select name="holderId" defaultValue={d.holder?.id ?? ""} className={wide}><option value="">Nobody</option>{d.staff.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.area === "AP" || a.area === "TG" ? states[a.area].en : a.area})</option>)}</select></Field>
                <Field label="Local leader who goes there" hint="For example the mandal's crop loss in-charge"><input name="localName" maxLength={100} defaultValue={c.localName} className={wide} /></Field>
                <Field label="Their mobile"><input name="localMobile" type="tel" maxLength={20} defaultValue={c.localMobile} className={wide} /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Next date"><input name="nextDate" type="date" required min={today} defaultValue={c.nextDate && c.nextDate >= today ? c.nextDate : today} className={wide} /></Field>
                  <Field label="What happens that day"><input name="nextWhat" maxLength={160} defaultValue={c.nextWhat} className={wide} /></Field>
                </div>
                <p className="text-[13px] text-muted">Phone them too: the control room cannot ring anyone or send an SMS.</p>
              </ActForm>
            </Card>
          )}
          {full && open && (
            <Card title={c.answer ? "Tell the person, then close" : "Write the answer"}>
              {c.answer && (
                <ActForm run={closeFarmCase} hidden={hidden} button="Close the record" className="mb-4 space-y-3 border-b border-line pb-4">
                  <label className={check}><input type="checkbox" name="told" required className={box} />I told the person: {answerKinds[c.answer.kind].toLowerCase()}.</label>
                  {c.ticketNo && c.type !== "family" && <p className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">When you close it, the person can read this answer on the website with ticket {c.ticketNo}.</p>}
                </ActForm>
              )}
              <ActForm key={c.answer?.at} run={answerFarmCase} hidden={hidden} button={c.answer ? "Change the answer" : "Save the answer"} tone="secondary">
                <Field label="Result"><select name="kind" required defaultValue={c.answer?.kind ?? ""} className={wide}><option value="" disabled>Choose</option>{Object.entries(answerKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="What the office, bank or company said" hint="Also when it is no. In plain words, as you would tell the person"><textarea name="text" required rows={3} maxLength={1000} defaultValue={c.answer?.text} className={wide} /></Field>
              </ActForm>
            </Card>
          )}
          {!open && <Card title="Closed"><p className="text-sm">Closed on {fmtDate(c.closedAt)}.</p>{manage && !c.erasedAt && <ActForm run={reopenFarmCase} hidden={hidden} button="Open again" tone="secondary" className="mt-3" />}</Card>}
          {manage && !c.erasedAt && (
            <Card title="If the person asks us to forget them">
              <p className="mb-3 text-[13px] text-muted">Removes the name, number, village, words, diary and files for good, and closes the record. Only {c.caseNo} stays, for the count.{c.ticketNo && " The ticket in the Grievance desk is not removed."}</p>
              <ActForm run={eraseFarmPerson} hidden={hidden} button="Remove their details" tone="danger" ask="Remove everything about this person for good? This cannot be undone." />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
