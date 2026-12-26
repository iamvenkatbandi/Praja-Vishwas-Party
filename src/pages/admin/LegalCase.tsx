import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { FileText } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import {
  addLegalCase, addLegalHelper, addLegalLine, addLegalProof, answerLegalCase, askLegalCost, editLegalCase, giveLegalCase, markLegalClock,
  removeLegalHelper, removeLegalProof, setLegalDate, setLegalStatus, withdrawLegalCost, writeLegalResult,
} from "@/actions";
import { useView } from "@/lib/api";
import { clocks, costStatus, dayIST, isEmergency, isOpen, legalStatus, legalTypes, localIST, rupees, type LegalCase, type LegalType } from "@/lib/legal";
import { states } from "@/lib/places";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, ClockRow, DayPill, LEGAL, LegalTabs, Pill, useNow } from "./legalParts";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, secondary } from "./ui";

type Data = ViewData<"admin.legalcase">;
const wide = cx(input, "w-full");
const KEEP_OUT = "Do not write what the member told the lawyer about the event. A court can order papers to be handed over.";

/** What kind of case, where and against whom. Used for a new call and to correct a case. */
function Details({ c, type, setType, lockState }: { c?: Partial<LegalCase>; type: LegalType | ""; setType: (t: LegalType) => void; lockState?: string }) {
  const [state, setState] = useState(c?.state ?? lockState ?? "");
  return (
    <>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Type">
          <select name="type" required value={type} onChange={(e) => setType(e.target.value as LegalType)} className={wide}>
            <option value="" disabled>Choose</option>
            {Object.entries(legalTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="What happened, in a few words"><input name="title" required minLength={3} maxLength={120} defaultValue={c?.title} placeholder="Without names, because it shows in lists" className={wide} /></Field>
        <Field label="State">
          <select name="state" required value={state} onChange={(e) => setState(e.target.value)} className={wide}>
            <option value="" disabled>Choose</option>
            {(["AP", "TG"] as const).filter((k) => !lockState || k === lockState).map((k) => <option key={k} value={k}>{states[k].en}</option>)}
          </select>
        </Field>
        <Field label="District">
          <select key={state} name="district" required disabled={!state} defaultValue={state === c?.state ? c?.district : ""} className={wide}>
            <option value="" disabled>Choose</option>
            {state && states[state as "AP" | "TG"].districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Police station or court"><input name="place" maxLength={160} defaultValue={c?.place} className={wide} /></Field>
        <Field label="The other side, if known"><input name="otherSide" maxLength={200} defaultValue={c?.otherSide} placeholder="So the lawyer can check for a link" className={wide} /></Field>
        {type === "defamation" && <Field label="Fact check number, if there is one"><input name="factNo" maxLength={12} defaultValue={c?.factNo} placeholder="FC-00001" className={wide} /></Field>}
      </div>
      <Field label="Short details" hint={KEEP_OUT}><textarea name="summary" rows={3} maxLength={2000} defaultValue={c?.summary} className={wide} /></Field>
    </>
  );
}

const Choice = ({ name, value, on, set, children }: { name: string; value: string; on: string; set: (v: string) => void; children: string }) => (
  <label className={cx("flex cursor-pointer items-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium", on === value ? "border-teal-700 bg-teal-50" : "border-line bg-white")}>
    <input type="radio" name={name} value={value} checked={on === value} onChange={() => set(value)} className="accent-teal-700" />{children}
  </label>
);

export function LegalNewCall() {
  const { me: u } = useView("admin.panel");
  const { canAdd } = useView("admin.legaldesk");
  const navigate = useNavigate();
  const [matter, setMatter] = useState("");
  const [type, setType] = useState<LegalType | "">("");
  const [now] = useState(() => localIST());
  return (
    <div className="pb-8">
      <AdminTitle title="New help call | Legal Wing" />
      <PageHead title="New help call" sub="Write it down while the caller is on the phone. In an emergency, phone a lawyer as soon as you have saved it." actions={<Link href={`${LEGAL}/calls`} className={cx(btn, secondary)}>Back to help calls</Link>} />
      <LegalTabs />
      {!canAdd ? <Card><p className="text-sm">Only the helpline and legal heads write down new calls.</p></Card> : (
        <Card className="max-w-4xl">
          <fieldset>
            <legend className="text-sm font-semibold">Is it about party work?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              <Choice name="ask" value="yes" on={matter} set={setMatter}>Yes, a party matter</Choice>
              <Choice name="ask" value="public" on={matter} set={setMatter}>No, a problem of the public</Choice>
              <Choice name="ask" value="personal" on={matter} set={setMatter}>No, a personal case</Choice>
            </div>
          </fieldset>
          {matter === "public" && <p className="mt-4 rounded-md bg-gold-50 px-4 py-3 text-sm">Ask the caller to use Report a problem on the website. It goes to the Grievance desk. Nothing is saved here.</p>}
          {matter === "personal" && <p className="mt-4 rounded-md bg-gold-50 px-4 py-3 text-sm">Say politely that the Legal Wing takes only party matters, and that the caller should see their own lawyer. Nothing is saved here.</p>}
          {matter === "yes" && (
            <ActForm run={addLegalCase} hidden={{ partyMatter: "yes" }} button="Save the call" keep onDone={(r) => navigate(`${LEGAL}/cases/${r.id}`)} className="mt-5 space-y-4">
              <Field label="Member who needs help" hint="Member number or mobile number. The wing helps only party members."><input name="member" required maxLength={40} placeholder="Member number or mobile" className={cx(input, "w-full md:w-1/2")} /></Field>
              <Details type={type} setType={setType} lockState={u.role === "founder" ? undefined : u.scopeState} />
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Caller's name"><input name="callerName" required maxLength={100} placeholder="Who is on the phone" className={wide} /></Field>
                <Field label="Caller's mobile"><input name="callerMobile" type="tel" required maxLength={20} className={wide} /></Field>
                <Field label="Time of the call"><input name="callAt" type="datetime-local" required defaultValue={now} className={wide} /></Field>
                {type === "arrest" && <Field label="Time of the arrest, if known"><input name="arrestAt" type="datetime-local" className={wide} /></Field>}
                {type !== "arrest" && type !== "attack" && type !== "advice" && type !== "" && (
                  <>
                    <Field label={type === "notice" ? "Last day to reply" : "Next date, if known"}><input name="nextDate" type="date" className={wide} /></Field>
                    {type !== "notice" && <Field label="What happens that day"><input name="nextWhat" maxLength={160} placeholder="Hearing" className={wide} /></Field>}
                  </>
                )}
              </div>
            </ActForm>
          )}
        </Card>
      )}
    </div>
  );
}

const stepNames = ["Call", "Give", "Accept", "Work", "Close"];
const stepOf = (c: Data["c"], hasResult: boolean) => (c.status === "new" ? 1 : c.status === "given" ? 2 : c.status === "active" ? (hasResult ? 4 : 3) : 5);

function Steps({ d }: { d: Data }) {
  const at = stepOf(d.c, d.hasResult);
  return (
    <ol className="mb-6 grid grid-cols-5 gap-2">
      {stepNames.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} className={cx("border-t-4 pt-1.5 text-[13px]", i < at ? "border-green-600 text-ink" : i === at ? "border-gold-500 font-semibold text-ink" : "border-line text-muted")}>{i + 1}. {s}</li>)}
    </ol>
  );
}

function Person({ label, p, remove }: { label: string; p?: { id: string; name: string; mobile?: string; active: boolean }; remove?: { caseId: string } }) {
  return (
    <div className="border-b border-line py-2.5 last:border-0">
      <p className="text-[13px] text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-sm font-semibold">{p?.name ?? "Nobody yet"}{p && !p.active && <span className="font-normal text-red-800"> (login suspended)</span>}</p>
        <CallLink mobile={p?.mobile}>{p?.mobile}</CallLink>
        {p && remove && <ActForm run={removeLegalHelper} hidden={{ id: remove.caseId, helper: p.id }} button="Remove" tone="link" ask={`${p.name} will no longer be able to open this case. Remove?`} className="flex items-center gap-2" />}
      </div>
    </div>
  );
}

const StaffOptions = ({ staff }: { staff: Data["staff"] }) => (
  <>
    {([["Near this place", true], ["Others", false]] as const).map(([label, near]) => {
      const list = staff.filter((a) => a.near === near);
      return list.length > 0 && <optgroup key={label} label={label}>{list.map((a) => <option key={a.id} value={a.id}>{a.name}{a.area && ` (${a.area === "AP" || a.area === "TG" ? states[a.area].en : a.area})`}{a.covers && ", covers this police station"}{!a.checked && ", not checked yet"}</option>)}</optgroup>;
    })}
  </>
);

/** One case, from the call to the end. What is shown depends on the person: see legalAccess in src/lib/legal.ts. */
export function LegalCasePage() {
  const { id } = useParams();
  const now = useNow();
  const { me: u } = useView("admin.panel");
  const d = useView("admin.legalcase", { id });
  const { c, full, manage } = d;
  const [edit, setEdit] = useState(false);
  const [type, setType] = useState<LegalType>(c.type);
  const hidden = { id: c.id };
  const open = isOpen(c);
  const mustAnswer = d.isLawyer && c.status === "given";
  const desk = open && (full || u.role === "legal_helpline");
  const today = dayIST(now);
  const list = clocks(c);
  return (
    <div className="pb-8">
      <AdminTitle title={`${c.caseNo} | Legal Wing`} />
      <PageHead eyebrow={c.caseNo} title={c.title} sub={[legalTypes[c.type], c.place, c.district, states[c.state as "AP" | "TG"].en].filter(Boolean).join(" · ")} actions={<><Badge value={legalStatus[c.status].badge} label={legalStatus[c.status].label} /><Link href={`${LEGAL}/cases`} className={cx(btn, secondary)}>All cases</Link></>} />
      <LegalTabs />
      {c.status !== "refused" && <Steps d={d} />}

      {mustAnswer && (
        <Card title="Can you take this case?" className="mb-6 border-gold-500">
          <p className="mb-3 text-sm">Read the details and the other side below. The diary and proof open after you accept.</p>
          <div className="grid items-start gap-5 md:grid-cols-2">
            <ActForm run={answerLegalCase} hidden={{ ...hidden, answer: "accept" }} button="Accept the case">
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="noLink" className="mt-0.5 size-4 accent-teal-700" />I have no link with the other side, and I have not worked for them on this matter.</label>
            </ActForm>
            <ActForm run={answerLegalCase} hidden={{ ...hidden, answer: "no" }} button="I cannot take it" tone="secondary" ask="Give this case back to the legal head?" />
          </div>
        </Card>
      )}
      {c.status === "new" && isEmergency(c) && <p className="mb-6 rounded-md bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">Emergency. Phone a lawyer now: the control room cannot ring anyone.</p>}

      {list.length > 0 && open && (
        <Card title="First steps" className="mb-6" actions={<span className="text-[13px] text-muted">Call came {fmtDate(c.callAt)}{c.arrestAt && ` · Arrested ${fmtDate(c.arrestAt)}`}</span>}>
          <ClockRow list={list} now={now} from={c.callAt} act={desk ? (k) => (
            <div className="mt-2 flex flex-wrap gap-2">
              {k.key === "court" && !c.arrestAt && (
                <ActForm run={markLegalClock} hidden={{ ...hidden, clock: "arrest" }} button="Save the time" tone="secondary" className="space-y-2">
                  <input name="at" type="datetime-local" required aria-label="Time of the arrest" className={input} />
                </ActForm>
              )}
              <ActForm run={markLegalClock} hidden={{ ...hidden, clock: k.key }} button="Mark as done" tone="secondary" className="space-y-2" />
              {k.key === "court" && <ActForm run={markLegalClock} hidden={{ ...hidden, clock: "released" }} button="Released before court" tone="secondary" className="space-y-2" />}
            </div>
          ) : undefined} />
        </Card>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card title="Details" actions={manage && open && !edit && <button type="button" onClick={() => { setType(c.type); setEdit(true); }} className="text-[13px] font-semibold text-teal-700 underline">Correct</button>}>
            {edit ? (
              <ActForm run={editLegalCase} hidden={hidden} button="Save" keep onDone={() => setEdit(false)} extra={<button type="button" onClick={() => setEdit(false)} className={cx(btn, secondary)}>Cancel</button>}>
                <Details c={c} type={type} setType={setType} lockState={u.role === "founder" ? undefined : u.scopeState} />
              </ActForm>
            ) : (
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2"><dt className="text-muted">Short details</dt><dd className="whitespace-pre-line">{c.summary || "None"}</dd></div>
                <div><dt className="text-muted">Other side</dt><dd className="font-semibold">{c.otherSide || "Not known"}</dd></div>
                <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{c.createdBy}, {fmtDate(c.createdAt)}</dd></div>
                {c.factNo && <div><dt className="text-muted">Fact check</dt><dd className="font-semibold">{d.factId ? <Link href={`/admin/fact-checks/${d.factId}`} className="text-teal-700 underline">{c.factNo}</Link> : c.factNo}</dd></div>}
                {c.reason && <div className="sm:col-span-2"><dt className="text-muted">Why it was not taken</dt><dd className="font-semibold">{c.reason}</dd></div>}
                {d.result && <div className="sm:col-span-2"><dt className="text-muted">Result</dt><dd className="whitespace-pre-line font-semibold">{d.result}</dd></div>}
              </dl>
            )}
          </Card>

          {full && (
            <Card title="Diary">
              {open && (
                <ActForm run={addLegalLine} hidden={hidden} button="Add to the diary" className="mb-5 space-y-3">
                  <Field label="What was done" hint={KEEP_OUT}><textarea name="text" required rows={2} maxLength={1000} className={wide} /></Field>
                  <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                    <Field label="Next date"><input name="nextDate" type="date" min={today} className={wide} /></Field>
                    <Field label="What happens that day"><input name="nextWhat" maxLength={160} placeholder="Bail hearing" className={wide} /></Field>
                  </div>
                </ActForm>
              )}
              <ol className="space-y-3">
                {d.diary.map((n) => <li key={n.id} className="border-l-2 border-teal-100 pl-4"><p className="text-[13px] text-muted">{fmtDate(n.at)} · {n.by}</p><p className="whitespace-pre-line text-sm">{n.text}</p></li>)}
              </ol>
              <p className="mt-4 text-[13px] text-muted">Lines cannot be changed. To correct one, add a new line.</p>
            </Card>
          )}

          {full && (
            <Card title={`Proof (${d.proof.length})`}>
              {d.proof.length > 0 && (
                <ul className="mb-5 divide-y divide-line">
                  {d.proof.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                      <FileText className="size-5 shrink-0 text-teal-700" />
                      <div className="min-w-48 flex-1">
                        {p.hasFile ? <a href={`/api/admin/legal-files/${c.id}/${p.id}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-teal-800 underline">{p.title}</a> : <p className="text-sm font-semibold">{p.title}</p>}
                        <p className="text-[13px] text-muted">{[p.from && `From ${p.from}`, `added by ${p.by}`, fmtDate(p.at)].filter(Boolean).join(" · ")}</p>
                        {p.holder && <p className="text-[13px] font-medium text-gold-600">Original kept by {p.holder}. Keep it safe and unchanged.</p>}
                      </div>
                      {manage && open && <ActForm run={removeLegalProof} hidden={{ ...hidden, proof: p.id }} button="Remove" tone="link" ask={`Remove "${p.title}" for good? Do this only if it was added by mistake.`} className="flex items-center gap-2" />}
                    </li>
                  ))}
                </ul>
              )}
              {open ? (
                <ActForm run={addLegalProof} hidden={hidden} button="Add proof" tone="secondary">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="What it is"><input name="title" required maxLength={120} placeholder="Meeting permission letter" className={wide} /></Field>
                    <Field label="Who gave it"><input name="from" maxLength={120} placeholder="Mandal Legal Coordinator" className={wide} /></Field>
                    <Field label="Photo or PDF" hint="JPG, PNG or PDF, at most 4 MB"><input name="file" type="file" accept="image/jpeg,image/png,application/pdf" className={wide} /></Field>
                    <Field label="Who keeps the original" hint="For a video, or a phone with the photo"><input name="holder" maxLength={160} className={wide} /></Field>
                  </div>
                </ActForm>
              ) : d.proof.length === 0 && <p className="text-sm text-muted">No proof was added.</p>}
            </Card>
          )}
          {full && c.status !== "refused" && (
            <Card title={`Costs${d.costs.length ? ` (${d.costs.length})` : ""}`} actions={d.canPay && d.costs.length > 0 && <Link href={`${LEGAL}/costs`} className="text-[13px] font-semibold text-teal-700 underline">Approve or mark as paid</Link>}>
              {d.costs.length > 0 && (
                <ul className="mb-5 divide-y divide-line">
                  {d.costs.map((x) => (
                    <li key={x.id} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-48 flex-1">
                        <p className="text-sm font-semibold">{x.what}</p>
                        <p className="text-[13px] text-muted">Asked by {x.by}, {fmtDate(x.at)}{x.why && ` · Not approved: ${x.why}`}</p>
                      </div>
                      <span className="font-semibold tabular-nums">{rupees(x.amount)}</span>
                      <Badge value={costStatus[x.status].badge} label={costStatus[x.status].label} />
                      {x.status === "asked" && (x.mine || manage) && <ActForm run={withdrawLegalCost} hidden={{ ...hidden, cost: x.id }} button="Take back" tone="link" ask="Take back this cost?" className="flex items-center gap-2" />}
                    </li>
                  ))}
                </ul>
              )}
              <ActForm run={askLegalCost} hidden={hidden} button="Ask for approval" tone="secondary">
                <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
                  <Field label="What it is for" hint="Without names: the Legal Fund in-charge reads it"><input name="what" required maxLength={160} placeholder="Court fee" className={wide} /></Field>
                  <Field label="Amount in rupees" hint="Whole rupees"><input name="amount" type="number" inputMode="numeric" required min={1} max={10000000} step={1} className={wide} /></Field>
                </div>
              </ActForm>
              <p className="mt-3 text-[13px] text-muted">This only keeps the record. The party pays outside the control room.</p>
            </Card>
          )}
          {!full && !mustAnswer && <p className="text-sm text-muted">The diary and proof are open only to the people working on the case.</p>}
        </div>

        <div className="min-w-0 space-y-6">
          {open && (
            <Card title="Next date" actions={c.nextDate && <DayPill day={c.nextDate} today={today} />}>
              <p className="font-display text-lg font-semibold">{c.nextDate ? fmtDay(c.nextDate) : "Not set"}</p>
              {c.nextWhat && <p className="text-sm text-muted">{c.nextWhat}</p>}
              {d.waits && <p className="mt-2"><Pill tone={d.waits.late ? "red" : "gold"}>{d.waits.text}</Pill></p>}
              {desk && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-[13px] font-semibold text-teal-700">Change the date</summary>
                  <ActForm run={setLegalDate} hidden={hidden} button="Save the date" tone="secondary" className="mt-3 space-y-3">
                    <Field label="Next date"><input name="nextDate" type="date" required min={today} className={wide} /></Field>
                    <Field label="What happens that day"><input name="nextWhat" maxLength={160} className={wide} /></Field>
                  </ActForm>
                </details>
              )}
            </Card>
          )}

          <Card title="People">
            <Person label="Member" p={{ id: "", name: `${c.memberName} (${c.memberNo})`, mobile: c.memberMobile, active: true }} />
            <Person label="Caller" p={{ id: "", name: c.callerName, mobile: c.callerMobile, active: true }} />
            <Person label="Lawyer" p={d.lawyer} />
            <Person label="Stand-in" p={d.standIn} />
            {d.helpers.map((p) => <Person key={p.id} label="Helping" p={p} remove={manage && open ? { caseId: c.id } : undefined} />)}
          </Card>

          {manage && open && (
            <Card title={c.status === "new" ? "Give to a lawyer" : "Change the lawyer"}>
              {d.staff.length ? (
                <ActForm key={`${d.lawyer?.id}-${d.standIn?.id}`} run={giveLegalCase} hidden={hidden} button="Save" keep tone={c.status === "new" ? "primary" : "secondary"}>
                  <Field label="Lawyer"><select name="lawyerId" required defaultValue={d.lawyer?.id ?? ""} className={wide}><option value="" disabled>Choose</option><StaffOptions staff={d.staff} /></select></Field>
                  <Field label="Stand-in" hint="Can open the case and help when the lawyer is away"><select name="standInId" defaultValue={d.standIn?.id ?? ""} className={wide}><option value="">Nobody</option><StaffOptions staff={d.staff} /></select></Field>
                </ActForm>
              ) : <p className="text-sm text-muted">No lawyer has a login yet. The founder adds them in Team and roles, with the role Lawyer.</p>}
            </Card>
          )}

          {full && open && d.staff.length > 0 && (
            <Card title="Ask an adviser">
              <ActForm run={addLegalHelper} hidden={hidden} button="Ask to help" tone="secondary">
                <Field label="Adviser or lawyer" hint="They can open this whole case from then on. Phone them too."><select name="helper" required defaultValue="" className={wide}><option value="" disabled>Choose</option><StaffOptions staff={d.staff.filter((a) => a.id !== d.lawyer?.id && a.id !== d.standIn?.id && !d.helpers.some((h) => h.id === a.id))} /></select></Field>
              </ActForm>
            </Card>
          )}

          {full && (
            <Card title={open ? "End of the case" : "Closed"}>
              {!open && <p className="text-sm">{c.status === "closed" ? "Closed" : "Not taken"} on {fmtDate(c.closedAt)}.</p>}
              {c.status === "active" && !d.hasResult && (
                <ActForm run={writeLegalResult} hidden={hidden} button="Save the result" tone="secondary"><Field label="Result" hint="The legal head then closes the case"><textarea name="result" required rows={2} maxLength={1000} className={wide} /></Field></ActForm>
              )}
              {d.hasResult && open && (manage ? <ActForm run={setLegalStatus} hidden={{ ...hidden, to: "closed" }} button="Close the case" ask="Close this case?" /> : <p className="text-sm text-muted">The result is written. The legal head will close the case.</p>)}
              {manage && !open && <ActForm run={setLegalStatus} hidden={{ ...hidden, to: "open" }} button="Open it again" tone="secondary" className="mt-3 space-y-3" ask="Open this case again?" />}
              {manage && open && !d.hasResult && (
                <details className={c.status === "active" ? "mt-4" : ""}>
                  <summary className="cursor-pointer text-[13px] font-semibold text-teal-700">Not a matter for the wing?</summary>
                  <ActForm run={setLegalStatus} hidden={{ ...hidden, to: "refused" }} button="Do not take it" tone="danger" className="mt-3 space-y-3"><Field label="Why"><input name="reason" required maxLength={300} placeholder="A personal case" className={wide} /></Field></ActForm>
                </details>
              )}
              {c.status !== "active" && open && !manage && <p className="text-sm text-muted">A lawyer must accept the case first.</p>}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
