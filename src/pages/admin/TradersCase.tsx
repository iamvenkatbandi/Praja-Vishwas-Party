import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import Link from "@/components/Link";
import {
  addMoneyComplaint, addTraderCase, addTraderFile, addTraderLine, answerTraderCase, closeTraderCase, editTraderCase, eraseTrader, giveTraderCase, joinTraderCase, leaveTraderCase, markLossStep, removeTraderFile, reopenTraderCase, setLoss, setLossPapers, unmarkLossStep,
} from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import {
  insuredKinds, isLoss, isPaper, listOf, lossTimes, paperName, paperStates, papersOf, stepName, traderCallers, traderLists, traderTypes, tradersPaused, typesIn, type Loss, type LossPaper, type LossStep, type TraderCaller, type TraderCase as Case, type TraderList, type TraderType,
} from "@/lib/traders";
import { answerKinds, stepOf, steps, wingOpen, wingStatus } from "@/lib/wing-work";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, Pill, useNow } from "./legalParts";
import { AgreeBox, AnswerCards, Cancel, DiaryCard, FilesCard, ForgetCard, GiveCard, Line, NEVER, NextDateCard, Options, PeopleCard, PlaceFields, Steps, box, check, placeOf, textLink, wide } from "./wingParts";
import { OtherWingCard } from "./wingPassParts";
import { OfficialHelp, TRADERS, TradersHead, TradersNotOn, listLinks, stateNames } from "./tradersParts";
import { Badge, Card, btn, cx, fmtDate, secondary } from "./ui";

type Data = ViewData<"admin.traderscase">;

const titles: Partial<Record<TraderType, string>> = { fraud: "QR payment to a wrong account", loss: "Fire in a kirana shop", vendor: "Six fruit vendors told to move", late: "Company pays 60 days late", power: "Power cut every afternoon", rules: "App changed its fee without a word", licence: "Food licence fee is due", tax: "GST notice to answer", register: "Udyam registration", loan: "Vendor loan sent back" };
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const Words = ({ c, type }: { c?: Pick<Case, "title" | "summary" | "business" | "due">; type: TraderType }) => (
  <>
    <Field label="The problem, in a few words" hint="Without names, because it shows in lists"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder={titles[type]} className={wide} /></Field>
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="Name of the shop or business, if any" hint="Shown only on the page of this record, never in a list"><input name="business" maxLength={160} defaultValue={c?.business} autoComplete="off" className={wide} /></Field>
      {!isLoss({ type }) && <Field label="Last day on the notice or paper" hint="Leave it empty if there is none"><input name="due" type="date" defaultValue={c?.due} className={wide} /></Field>}
    </div>
    <Field label="Short details" hint={`${NEVER} Also no PIN, password or card number.`}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
  </>
);

/** Whose name is kept, the line that is read to them, and the name and number. */
function PersonFields() {
  const [who, setWho] = useState<TraderCaller | "">("");
  return (
    <>
      <fieldset>
        <legend className="text-sm font-semibold">Whose name do we write? Ask the age first.</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["self", "family"] as const).map((k) => (
            <label key={k} className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", who === k ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
              <input type="radio" name="who" value={k} required checked={who === k} onChange={() => setWho(k)} className="accent-teal-700" />{traderCallers[k]}
            </label>
          ))}
        </div>
        {who === "family" && <p className="mt-2 rounded-md bg-gold-50 px-4 py-3 text-sm">Write only the name and number of the family member who calls.</p>}
      </fieldset>
      <AgreeBox adult="The person whose name I write is 18 or older." />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={who === "family" ? "Name of the family member" : "Name"}><input name="name" required maxLength={100} autoComplete="off" className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" required maxLength={20} autoComplete="off" className={wide} /></Field>
      </div>
    </>
  );
}

const LossFields = ({ l, type, today }: { l?: Loss; type: TraderType; today: string }) => (
  <div className="grid gap-3 md:grid-cols-3">
    <Field label={type === "fraud" ? "Day of the payment" : "Day it happened"} hint={type === "fraud" ? "From 1 January 2027, the 5 days of the rule count from it" : undefined}><input name="lossDay" type="date" required max={today} defaultValue={l?.day} className={wide} /></Field>
    <Field label="Loss in rupees, about" hint="As the owner says. Never shown in a list"><input name="amount" inputMode="numeric" maxLength={12} defaultValue={l?.amount} className={wide} /></Field>
    {type === "loss" && <Field label="Is the shop insured?"><select name="insured" required defaultValue={l?.insured ?? ""} className={wide}><Options list={insuredKinds} /></select></Field>}
  </div>
);

/** A complaint that skips the wing. After saving, only the Founder can open it. */
function MoneyForm({ constituencies, today }: { constituencies: Data["constituencies"]; today: string }) {
  const [no, setNo] = useState("");
  if (no) return (
    <div className="space-y-3 text-sm">
      <p className="font-semibold">Saved as {no}. Only the Founder can open it now.</p>
      <p className="text-muted">You cannot see it any more, and nobody in the wing can. Tell the caller the number, and speak to nobody in the area about it. Phone the Founder&rsquo;s office too: the control room cannot ring anyone.</p>
      <Link href={TRADERS} className={cx(btn, secondary)}>Back to Today</Link>
    </div>
  );
  return (
    <ActForm run={addMoneyComplaint} button="Save for the Founder" keep onDone={(r) => setNo(r.no ?? "")} className="space-y-5">
      <div className="space-y-2 rounded-md bg-red-50 px-4 py-3 text-sm text-red-900">
        <p><b>This skips the whole wing.</b> Only the Founder opens it, and the local leader never hears who complained.</p>
        <p>The party takes no money from shops. Tell the caller to pay nothing. If there is a threat, call the police now: <a href="tel:112" className="font-bold underline">112</a>.</p>
      </div>
      <PlaceFields constituencies={constituencies} mandal="known" />
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Who asked for money, if the caller knows"><input name="about" maxLength={160} autoComplete="off" className={wide} /></Field>
        <Field label="Day, if known"><input name="moneyDay" type="date" max={today} className={wide} /></Field>
      </div>
      <Field label="What happened" hint={NEVER}><textarea name="what" required minLength={3} rows={4} maxLength={2000} className={wide} /></Field>
      <fieldset className="space-y-3 rounded-lg border border-line p-4">
        <legend className="px-1 text-sm font-semibold">The caller, only if they want</legend>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Name"><input name="name" maxLength={100} autoComplete="off" className={wide} /></Field>
          <Field label="Mobile"><input name="mobile" type="tel" maxLength={20} autoComplete="off" className={wide} /></Field>
        </div>
        <label className={check}><input type="checkbox" name="agreed" className={box} />The caller is 18 or older, and agreed that the Founder gets the name and number.</label>
      </fieldset>
    </ActForm>
  );
}

const MONEY = "money";
export function TraderNew() {
  const now = useNow();
  const d = useView("admin.tradersdesk");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const asked = params.get("type") ?? "";
  const [pick, setPick] = useState<TraderType | typeof MONEY | "">(Object.hasOwn(traderTypes, asked) ? (asked as TraderType) : "");
  const today = dayIST(now);
  const type = pick === MONEY ? "" : pick;
  const stop = d.states.filter((x) => x.election).map((x) => x.state);
  // Vendors of one street, or shops with the same buyer, share one record. A loss or a paper is one record for each business.
  const same = type && !isLoss({ type }) && !isPaper({ type }) ? d.cases.filter((c) => c.status !== "closed" && c.type === type).slice(0, 8) : [];
  return (
    <div className="pb-8">
      <TradersHead title={type && isLoss({ type }) ? "New loss or fraud" : type && isPaper({ type }) ? "New paper or loan file" : "New help call"} sub="Write it down while the person is on the phone." actions={<Link href={TRADERS} className={cx(btn, secondary)}>Back to Today</Link>} />
      {!d.on ? <TradersNotOn /> : !d.canAdd ? <Card><p className="text-sm">Only the wing writes down new calls.</p></Card> : (
        <Card className="max-w-4xl">
          <div className="space-y-5">
            <Field label="What is it about?" hint="Pay of shop staff goes to the Workers' Wing. Pension, ration, roads and water supply at home go to the Grievance desk.">
              <select value={pick} onChange={(e) => setPick(e.target.value as TraderType)} className={cx(wide, "md:w-1/2")}>
                <option value="" disabled>Choose</option>
                {(["losses", "calls", "papers"] as TraderList[]).map((k) => <optgroup key={k} label={traderLists[k]}>{typesIn(k).map((x) => <option key={x} value={x}>{traderTypes[x]}</option>)}</optgroup>)}
                <optgroup label="Only for the Founder"><option value={MONEY}>Somebody asked for money in the party&rsquo;s name</option></optgroup>
              </select>
            </Field>
            {pick === MONEY && <MoneyForm constituencies={d.constituencies} today={today} />}
            {type !== "" && (
              <ActForm key={type} run={addTraderCase} hidden={{ type }} button={isLoss({ type }) ? "Save the loss" : isPaper({ type }) ? "Save the file" : "Save the call"} keep onDone={(r) => navigate(r.id ? `${TRADERS}/problems/${r.id}` : TRADERS)} className="space-y-5">
                {tradersPaused.includes(type) && stop.length > 0 && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Election time is on in {stateNames(stop)}. No names are taken there for loans and schemes. Tell the person to go to the bank or the municipality.</p>}
                <OfficialHelp type={type} />
                {isLoss({ type }) && (
                  <>
                    <label className={check}><input type="checkbox" name="first" className={box} />{type === "fraud" ? "The owner called 1930." : "101 or 112 was called, or nobody is in danger."}</label>
                    {type === "fraud" && <label className={check}><input type="checkbox" name="bank" className={box} />The owner told the bank.</label>}
                    <LossFields type={type} today={today} />
                  </>
                )}
                {same.length > 0 && (
                  <div className="rounded-md bg-gold-50 px-4 py-3 text-sm">
                    <p><b>These records are about the same kind of problem.</b> If it is the same place or the same buyer, add the business there and do not start a new record.</p>
                    <ul className="mt-1">{same.map((c) => <li key={c.id}><Link href={`${TRADERS}/problems/${c.id}`} className="font-semibold text-teal-700 underline">{c.caseNo} · {c.title}, {placeOf(c)}</Link></li>)}</ul>
                  </div>
                )}
                <PersonFields />
                <PlaceFields constituencies={d.constituencies} mandal="known" />
                <Words type={type} />
              </ActForm>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/** The other businesses with the same problem, such as the vendors of one street. */
function SameProblemCard({ d }: { d: Data }) {
  const { c, manage } = d;
  const [add, setAdd] = useState(false);
  const open = wingOpen(c);
  if (c.erasedAt || (!open && !c.others.length)) return null;
  return (
    <Card title={`Others with the same problem (${c.others.length})`} actions={open && !add && <button type="button" onClick={() => setAdd(true)} className={textLink}>Add one more</button>}>
      {c.others.length > 0 && (
        <ul className="-mt-2 mb-3">
          {c.others.map((o) => (
            <li key={o.id} className="flex flex-wrap items-end gap-x-4 border-b border-line last:border-0">
              <div className="min-w-0 flex-1 [&>div]:border-0"><Line label={o.who === "family" ? "Family member" : "Owner"} name={o.name} mobile={o.mobile} note={`Agreed on ${fmtDate(o.agreedAt)}, written down by ${o.by}`} /></div>
              {manage && <ActForm run={leaveTraderCase} hidden={{ id: c.id, other: o.id }} button="Remove" tone="link" ask={`Remove ${o.name} and the number for good?`} className="pb-3" />}
            </li>
          ))}
        </ul>
      )}
      {add && open ? (
        <ActForm run={joinTraderCase} hidden={{ id: c.id }} button="Add to this record" keep onDone={() => setAdd(false)} className="space-y-4" extra={<Cancel go={() => setAdd(false)} />}><PersonFields /></ActForm>
      ) : c.others.length === 0 && <p className="text-sm text-muted">When another business calls about the same thing, add it here. One answer then serves all of them.</p>}
    </Card>
  );
}

/* ---------- a loss ---------- */

const marked = (m: { at: string; by: string }) => `${fmtDate(m.at)}, ${m.by}`;

/** The steps of a loss, each marked by the person who did it. */
function LossCard({ d, today }: { d: Data; today: string }) {
  const { c, loss } = d;
  const [mode, setMode] = useState<"" | "papers" | "details">("");
  const l = c.loss;
  if (!l || !loss) return null;
  const fraud = c.type === "fraud";
  const close = () => setMode("");
  const open = wingOpen(c);
  const may = d.full && open;
  const { days, missing } = loss;
  const s = l.steps;
  const rows: { k: LossStep | "papers"; when: string; what: string; help: string; due?: string }[] = fraud
    ? [
        { k: "first", when: lossTimes[0], what: "call 1930", help: "The owner calls. Note the complaint number.", due: days.visit },
        { k: "visit", when: lossTimes[0], what: "tell the bank", help: "By phone at once, then in writing. Ask to stop the payment.", due: days.visit },
        { k: "papers", when: lossTimes[2], what: "collect the papers", help: "The owner keeps every original. We only look.", due: days.papers },
        { k: "claim", when: "Within 45 days", what: "the bank's answer", help: s.visit ? days.last ? "The bank must decide in 45 days." : "Ask for it in writing. After 45 days the owner can complain." : "Tell the bank first.", due: s.visit && days.claim },
      ]
    : [
        { k: "first", when: lossTimes[0], what: "keep people safe", help: "Call 101 or 112. Goods come later.", due: "" },
        { k: "visit", when: lossTimes[1], what: "visit the shop", help: "One person goes, and stays the one they call.", due: days.visit },
        ...(l.insured === "no" ? [] : [{ k: "insurer" as const, when: lossTimes[1], what: "the insurance company", help: l.insured === "ask" ? "Ask first if the shop is insured, and write it above." : "The owner phones the company. Nothing is thrown away before it has looked.", due: days.insurer }]),
        { k: "papers", when: lossTimes[2], what: "collect the papers", help: "The owner keeps every original. We only look.", due: days.papers },
        { k: "claim", when: lossTimes[3], what: l.insured === "yes" ? "send the claim" : "ask for a loan or relief", help: l.insured === "yes" ? "The owner sends it. A lawyer reads it first if it is a big loss." : "At the bank or the government office. We promise nothing.", due: days.claim },
      ];
  /** What a person may mark now. Calling 1930 and the bank happens on the phone, so the helpline marks those too. */
  const can = (k: LossStep) => open && !s[k] && (may || (fraud ? k === "first" || k === "visit" : k === "first")) && (k !== "claim" || !!s.visit) && (k !== "insurer" || l.insured === "yes") && (k !== "claim" || l.insured !== "yes" || !!s.insurer);
  const buttons: Record<LossStep, string> = fraud ? { first: "1930 was called", visit: "The bank was told", insurer: "", claim: "The bank answered" } : { first: "Mark as done", visit: "We visited", insurer: "The company was told", claim: l.insured === "yes" ? "The claim was sent" : "The request was sent" };
  return (
    <Card title={fraud ? "After the payment" : "After the loss"} actions={may && mode !== "details" && <button type="button" onClick={() => setMode("details")} className={textLink}>{l.day ? "Correct" : "Write what happened"}</button>}>
      {mode === "details" ? (
        <ActForm run={setLoss} hidden={{ id: c.id }} button="Save" keep onDone={close} className="mb-4 space-y-3 border-b border-line pb-4" extra={<Cancel go={close} />}><LossFields l={l} type={c.type} today={today} /></ActForm>
      ) : (
        <dl className="mb-4 grid gap-4 border-b border-line pb-4 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">{fraud ? "Day of the payment" : "Day it happened"}</dt><dd className="font-semibold">{l.day ? fmtDay(l.day) : "Not written yet"}</dd></div>
          <div><dt className="text-muted">Loss, about</dt><dd className="font-semibold">{l.amount ? rupees(l.amount) : "Not known"}</dd></div>
          {fraud ? <div><dt className="text-muted">Last day to tell the bank and 1930, by the rule</dt><dd className="font-semibold">{days.last ? fmtDay(days.last) : l.day ? "Today. The new rule starts with payments of 1 January 2027" : "Write the day first"}</dd></div> : <div><dt className="text-muted">Insured</dt><dd className="font-semibold">{insuredKinds[l.insured]}</dd></div>}
        </dl>
      )}
      <ol className="-mb-3 divide-y divide-line">
        {rows.map(({ k, when, what, help, due }, i) => {
          const papers = k === "papers";
          const done = papers ? undefined : s[k];
          const ok = papers ? !missing.length : !!done;
          return (
            <li key={k} className="py-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-52 flex-1">
                  <p className="text-sm font-semibold">{i + 1}. {when}: {what}</p>
                  <p className="text-[13px] text-muted">{done ? `${done.no ? "Nothing more to claim, or their wish" : stepName(c.type, k as LossStep)}, ${marked(done)}` : papers && !ok ? `Missing: ${missing.map((x) => paperName(c.type, x)).join(", ")}` : help}</p>
                </div>
                {ok ? <Pill tone={done?.no ? "grey" : "teal"}>{done?.no ? "Ended" : papers ? "All there" : "Done"}</Pill> : due && open && <span className={cx("text-[13px]", due < today ? "font-semibold text-red-800" : "text-muted")}>by {fmtDay(due)}</span>}
                {may && done && <ActForm run={unmarkLossStep} hidden={{ id: c.id, step: k }} button="Take back" tone="link" ask="Was this marked by mistake?" className="flex items-center" />}
                {!papers && can(k) && <ActForm run={markLossStep} hidden={{ id: c.id, step: k }} button={buttons[k]} tone="secondary" className="flex items-center" />}
                {k === "claim" && may && !done && s.visit && <ActForm run={markLossStep} hidden={{ id: c.id, step: k, no: "yes" }} button={fraud ? "They do not go on" : "Nothing to claim"} tone="link" ask={fraud ? "Does the owner not want to go on, or is the money back already?" : "Is there nothing to claim, or does the owner not want to?"} className="flex items-center" />}
                {may && papers && mode !== "papers" && <button type="button" onClick={() => setMode("papers")} className={ok ? textLink : cx(btn, secondary)}>{ok ? "Change" : "Mark the papers"}</button>}
              </div>
              {papers && mode === "papers" && (
                <ActForm run={setLossPapers} hidden={{ id: c.id }} button="Save" keep onDone={close} className="mt-3 space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={close} />}>
                  <div className="grid gap-3 sm:grid-cols-3">{(Object.entries(papersOf(c.type)) as [LossPaper, string][]).map(([x, label]) => <Field key={x} label={label}><select name={x} defaultValue={l.papers[x] ?? "no"} className={wide}>{Object.entries(paperStates).map(([y, v]) => <option key={y} value={y}>{v}</option>)}</select></Field>)}</div>
                </ActForm>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const nextStep: Record<TraderList, string> = { calls: "Go to the municipality with them", losses: "Call the owner", papers: "Go to the bank with the owner" };
const aFile: Record<TraderList, string> = { calls: "Written notice", losses: "Photo of the damage", papers: "Letter from the office" };
const saidBy: Record<TraderList, string> = { calls: "What the office, the buyer or the company said", losses: "What the bank, the insurance company or the office decided", papers: "What the office or the bank said" };

/** One problem, from the call to the answer. What is shown depends on the person: see tradersAccess in src/lib/traders.ts. */
export function TraderCase() {
  const { id } = useParams();
  const now = useNow();
  const d = useView("admin.traderscase", { id });
  const { c, manage, loss } = d;
  const [edit, setEdit] = useState(false);
  const open = wingOpen(c);
  const today = dayIST(now);
  const all = 1 + c.others.length;
  const list = listOf(c);
  return (
    <div className="pb-8">
      <TradersHead eyebrow={c.caseNo} title={c.title} sub={[traderTypes[c.type], placeOf(c), c.constituency && `${c.constituency} constituency`, states[c.state].en].filter(Boolean).join(" · ")} actions={<><Badge value={wingStatus[c.status].badge} label={wingStatus[c.status].label} /><Link href={listLinks[list]} className={cx(btn, secondary)}>Back to the list</Link></>} />
      <Steps list={loss ? lossTimes.map((label) => ({ label })) : steps.map((label) => ({ label }))} at={loss ? (open ? loss.at : 5) : stepOf({ status: c.status, answered: !!c.answer })} />
      <div className="mb-6 flex flex-wrap items-center gap-2 empty:hidden">
        {all > 1 && <Pill tone="teal">{all} businesses</Pill>}
        {!c.erasedAt && <Pill tone={c.who === "ask" ? "gold" : "grey"}>{traderCallers[c.who]}</Pill>}
        {d.waits && <Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill>}
      </div>
      {open && !c.answer && <div className="mb-6"><OfficialHelp type={c.type} /></div>}
      {c.who === "ask" && open && <p className="mb-6 rounded-md bg-gold-50 px-4 py-3 text-sm"><b>Ask the age first.</b> This came from the Grievance desk or another wing. If the person is below 18, speak to a parent. {manage ? "Then choose Correct in Details." : "Then ask your district or state head to correct the record."}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <LossCard d={d} today={today} />
          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => setEdit(true)} className={textLink}>Correct</button>}>
            {edit && open ? (
              <ActForm run={editTraderCase} hidden={{ id: c.id }} button="Save" keep className="space-y-4" onDone={() => setEdit(false)} extra={<Cancel go={() => setEdit(false)} />}>
                <Field label="Whose name is written here"><select name="who" required defaultValue={c.who} className={wide}>{Object.entries(traderCallers).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <PlaceFields p={c} constituencies={d.constituencies} mandal="known" />
                <Words c={c} type={c.type} />
              </ActForm>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-muted">Short details</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                {c.due && <div><dt className="text-muted">Last day on the notice or paper</dt><dd className="font-semibold">{fmtDay(c.due)}</dd></div>}
                {c.business && <div><dt className="text-muted">Shop or business</dt><dd className="font-semibold">{c.business}</dd></div>}
                <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                {c.ticketNo && <div><dt className="text-muted">Ticket of the Grievance desk</dt><dd className="font-semibold">{c.ticketNo}</dd></div>}
                {c.answer && <div className="sm:col-span-2"><dt className="text-muted">Answer: {answerKinds[c.answer.kind]}</dt><dd className="whitespace-pre-line font-semibold">{c.answer.text || "Removed"}</dd></div>}
              </dl>
            )}
          </Card>
          {list === "calls" && <SameProblemCard d={d} />}
          <DiaryCard d={d} run={addTraderLine} placeholder={nextStep[list]} />
          <FilesCard d={d} path="/api/admin/traders-files" add={addTraderFile} remove={removeTraderFile} placeholder={c.type === "fraud" ? "Picture of the payment, without the account number" : aFile[list]} />
        </div>

        <div className="min-w-0 space-y-6">
          <NextDateCard c={c} today={today} />
          <PeopleCard d={d} who={c.who === "family" ? "Family member" : "Owner"} />
          <GiveCard d={d} run={giveTraderCase} today={today} hint={loss ? "One named person who stays with the owner until it is settled" : "For example the constituency's coordinator or the mandal leader"} />
          {loss && !c.loss?.steps.claim && open && c.answer && <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">Before you close: mark the last step on the left, or that there is nothing more to claim.</p>}
          <AnswerCards d={d} answer={answerTraderCase} close={closeTraderCase} reopen={reopenTraderCase} said={saidBy[list]} isPrivate={false} told={all > 1 ? `I told all ${all} of them` : "I told the owner"} />
          <OtherWingCard from="traders" c={c} to={d.passTo} list={listLinks[list]} />
          <ForgetCard d={d} run={eraseTrader} what={`${all > 1 ? "names and numbers of all " + all : "name, number"}, words, name of the shop, diary${loss ? ", steps and amount" : ""} and files`} />
        </div>
      </div>
    </div>
  );
}
