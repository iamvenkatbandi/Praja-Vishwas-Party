import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Check, Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { addPollCall, checkCandidatePaper, deleteLegalCandidate, fileLegalCandidate, giveLegalCandidate, givePollCall, notePollCall, saveLegalCandidate } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { electionTypes, pollProblems } from "@/lib/legal-elections";
import { states } from "@/lib/places";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill, LEGAL, LegalTabs, Pill, StaffOptions, useNow } from "./legalParts";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";

/* The Legal Wing's Elections tab: candidates' nomination papers, and booth problems on polling day. */

type List = ViewData<"admin.legalelections">;
type Call = List["calls"][number];
type One = ViewData<"admin.legalcandidate">;
type StateKey = "AP" | "TG";

const HOME = `${LEGAL}/elections`;
const wide = cx(input, "w-full");
const placeText = (c: { seat: string; district: string }) => (c.seat === c.district ? c.seat : `${c.seat} · ${c.district}`);

function PlaceFields({ c, seatLabel }: { c?: { state: string; district: string; seat: string }; seatLabel: string }) {
  const { me: u } = useView("admin.panel");
  const lock = u.role === "founder" ? undefined : u.scopeState;
  const [state, setState] = useState(c?.state ?? lock ?? "");
  return (
    <>
      <Field label="State">
        <select name="state" required value={state} onChange={(e) => setState(e.target.value)} className={wide}>
          <option value="" disabled>Choose</option>
          {(["AP", "TG"] as const).filter((k) => !lock || k === lock).map((k) => <option key={k} value={k}>{states[k].en}</option>)}
        </select>
      </Field>
      <Field label="District">
        <select key={state} name="district" required disabled={!state} defaultValue={state === c?.state ? c?.district : u.scopeDistrict ?? ""} className={wide}>
          <option value="" disabled>Choose</option>
          {state && states[state as StateKey].districts.map((d) => <option key={d}>{d}</option>)}
        </select>
      </Field>
      <Field label={seatLabel}><input name="seat" required maxLength={120} defaultValue={c?.seat} className={wide} /></Field>
    </>
  );
}

/* ---------- polling day ---------- */

function CallForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  return (
    <ActForm run={addPollCall} button="Save the call" keep onDone={onDone} className="space-y-4" extra={<button type="button" onClick={onCancel} className={cx(btn, secondary)}>Cancel</button>}>
      <div className="grid gap-3 md:grid-cols-3">
        <Field label="Problem">
          <select name="problem" required defaultValue="" className={wide}>
            <option value="" disabled>Choose</option>
            {Object.entries(pollProblems).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Caller's name"><input name="callerName" required maxLength={100} placeholder="Our booth agent or member" className={wide} /></Field>
        <Field label="Caller's mobile"><input name="callerMobile" type="tel" required maxLength={20} className={wide} /></Field>
        <PlaceFields seatLabel="Constituency, ward or village" />
        <Field label="Booth number or name"><input name="booth" required maxLength={120} className={wide} /></Field>
        <Field label="What happened, if there is time" className="md:col-span-2"><input name="note" maxLength={500} className={wide} /></Field>
      </div>
    </ActForm>
  );
}

const since = (at: string, now: number) => {
  const min = Math.max(0, Math.floor((now - Date.parse(at)) / 60e3));
  return min < 60 ? `${min} min ago` : min < 24 * 60 ? `${Math.floor(min / 60)} h ${min % 60} min ago` : fmtDate(at);
};

function PollCall({ c, staff, now }: { c: Call; staff: List["staff"][string]; now: number }) {
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-52 flex-1">
          <p className="font-semibold text-ink">{pollProblems[c.problem]}</p>
          <p className="text-sm">Booth {c.booth} · {placeText(c)}</p>
          {c.note && <p className="mt-1 whitespace-pre-line text-sm">{c.note}</p>}
          <p className="mt-1 text-[13px] text-muted">{c.callNo} · Call came {since(c.at, now)}</p>
        </div>
        {c.doneAt ? <Pill tone="teal">Solved</Pill> : c.lawyer ? <Pill tone="gold">With a lawyer</Pill> : <Pill tone="red">Needs a lawyer</Pill>}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        <CallLink mobile={c.callerMobile}>Call {c.callerName}</CallLink>
        {c.lawyer && <CallLink mobile={c.lawyer.mobile}>Call lawyer {c.lawyer.name}</CallLink>}
      </div>
      {c.lines.length > 0 && <ul className="mt-3 space-y-1 border-l-2 border-line pl-3 text-sm">{c.lines.map((l) => <li key={l.id}>{l.text} <span className="text-[13px] text-muted">{l.by}, {fmtDate(l.at)}</span></li>)}</ul>}
      {c.doneAt ? (
        <ActForm run={notePollCall} hidden={{ id: c.id, do: "open" }} button="Open again" tone="link" className="mt-3 flex items-center gap-2" />
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {c.manage && (
            <ActForm key={c.lawyer?.id} run={givePollCall} hidden={{ id: c.id }} button={c.lawyer ? "Change lawyer" : "Give to lawyer"} keep tone={c.lawyer ? "secondary" : "primary"} className="flex min-w-0 flex-wrap items-center gap-2">
              <select name="lawyerId" required defaultValue={c.lawyer?.id ?? ""} aria-label="Lawyer" className={cx(input, "w-full min-w-0 sm:w-auto sm:flex-1")}><option value="" disabled>Choose a lawyer</option><StaffOptions staff={staff ?? []} /></select>
            </ActForm>
          )}
          <PollNote id={c.id} />
        </div>
      )}
    </li>
  );
}

/** One box for what was done, with two ways to save it. */
function PollNote({ id }: { id: string }) {
  const [text, setText] = useState("");
  const hidden = { id, text };
  const done = () => setText("");
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="What was done" placeholder="What was done" className={cx(input, "w-full min-w-0 sm:w-auto sm:flex-1")} />
      <ActForm run={notePollCall} hidden={{ ...hidden, do: "note" }} button="Add" tone="secondary" onDone={done} className="contents" />
      <ActForm run={notePollCall} hidden={{ ...hidden, do: "solved" }} button="Solved" tone="secondary" onDone={done} className="contents" />
    </div>
  );
}

/* ---------- the tab ---------- */

export function LegalElections() {
  const now = useNow("admin.legalelections");
  const d = useView("admin.legalelections");
  const [calling, setCalling] = useState(false);
  const [solved, setSolved] = useState(false);
  const today = dayIST(now);
  const open = d.calls.filter((c) => !c.doneAt);
  const done = d.calls.filter((c) => c.doneAt).reverse();
  const candidates = !d.helpline && (
    <Card key="candidates" title={`Candidates' papers (${d.candidates.length})`} actions={d.canAdd && <Link href={`${HOME}/new`} className={cx(btn, primary)}><Plus className="size-4" /> Add a candidate</Link>}>
      {d.candidates.length ? (
        <ul className="divide-y divide-line">
          {d.candidates.map((c) => (
            <li key={c.id}>
              <Link href={`${HOME}/${c.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                <span className="min-w-52 flex-1 font-semibold text-ink">
                  {c.name}
                  <span className="block text-[13px] font-normal text-muted">{[electionTypes[c.election], placeText(c), c.lawyers.join(" and ")].filter(Boolean).join(" · ")}</span>
                  {c.waits && <span className={cx("block text-[13px] font-medium", c.waits.late ? "text-red-800" : "text-gold-600")}>{c.waits.text}</span>}
                </span>
                <span className="text-[13px] text-muted">{c.ready} of {c.papers} papers ready</span>
                {c.filedAt ? <Badge value="verified" label={`Filed ${fmtDay(dayIST(c.filedAt))}`} /> : c.lastDay && <span className="text-right text-[13px] text-muted"><span className="block">Last day {fmtDay(c.lastDay)}</span><DayPill day={c.lastDay} today={today} /></span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">{d.canAdd ? "No candidates yet. Add each one, then choose the two lawyers who check the papers." : "No candidate's papers are given to you."}</p>}
    </Card>
  );
  const calls = (
    <Card key="calls" title={`Polling day calls (${open.length} open)`} actions={d.canCall && !calling && <button type="button" onClick={() => setCalling(true)} className={cx(btn, primary)}><Plus className="size-4" /> New polling day call</button>}>
      {calling && <div className="mb-4 rounded-lg border border-line p-4"><CallForm onDone={() => setCalling(false)} onCancel={() => setCalling(false)} /></div>}
      {open.length ? <ul className="divide-y divide-line">{open.map((c) => <PollCall key={c.id} c={c} staff={d.staff[c.district]} now={now} />)}</ul> : <p className="text-sm text-muted">{d.canCall ? "No open calls. On polling day, write down each booth problem here, then phone a lawyer." : "No polling day call is given to you."}</p>}
      {done.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <button type="button" aria-expanded={solved} onClick={() => setSolved(!solved)} className="text-[13px] font-semibold text-teal-700 underline">{solved ? "Hide" : "Show"} solved calls ({done.length})</button>
          {solved && <ul className="divide-y divide-line">{done.map((c) => <PollCall key={c.id} c={c} staff={[]} now={now} />)}</ul>}
        </div>
      )}
    </Card>
  );
  return (
    <div className="pb-8">
      <AdminTitle title="Elections | Legal Wing" />
      <PageHead title="Elections" sub={d.helpline ? "Booth problems on polling day. The control room cannot ring anyone: always phone the lawyer too." : "Two lawyers check every candidate's papers. On polling day, booth problems come here."} />
      <LegalTabs />
      {!d.on ? (
        <Card title="Not switched on yet"><p className="text-sm">Run <code>supabase/migrations/008_pvp_legal_elections.sql</code> once in the Supabase SQL editor, then open this page again.</p></Card>
      ) : <div className="space-y-6">{open.length > 0 || d.helpline ? [calls, candidates] : [candidates, calls]}</div>}
    </div>
  );
}

/* ---------- one candidate ---------- */

function CandidateForm({ d, onDone, onCancel }: { d?: One; onDone: (r: { id?: string }) => void; onCancel: () => void }) {
  const c = d?.c;
  return (
    <ActForm run={saveLegalCandidate} hidden={c ? { id: c.id, seen: c.updatedAt } : {}} button="Save" keep onDone={onDone} className="space-y-4" extra={<button type="button" onClick={onCancel} className={cx(btn, secondary)}>Cancel</button>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Candidate's name"><input name="name" required maxLength={100} defaultValue={c?.name} className={wide} /></Field>
        <Field label="Mobile"><input name="mobile" type="tel" maxLength={20} defaultValue={c?.mobile} className={wide} /></Field>
        {!c && (
          <Field label="Election">
            <select name="election" required defaultValue="" className={wide}>
              <option value="" disabled>Choose</option>
              {Object.entries(electionTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        )}
        <PlaceFields c={c} seatLabel="Constituency, ward or village" />
        <Field label="Last day to file, from the election notice"><input name="lastDay" type="date" defaultValue={c?.lastDay} className={wide} /></Field>
      </div>
      {d && <Field label="Papers to check" hint="One on each line. If you change a line, both lawyers must check it again."><textarea name="papers" rows={16} maxLength={12000} defaultValue={d.papers.map((p) => p.text).join("\n")} className={cx(wide, "leading-relaxed")} /></Field>}
    </ActForm>
  );
}

function PaperRow({ p, d }: { p: One["papers"][number]; d: One }) {
  const [wrong, setWrong] = useState(false);
  const hidden = { id: d.c.id, paper: p.id, seen: p.text };
  const act = d.checker && !d.c.filedAt;
  return (
    <li className="py-3.5">
      <div className="flex items-start gap-3">
        <span className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border", p.ready ? "border-green-700 bg-green-700 text-white" : p.problem ? "border-red-600" : "border-line")}>{p.ready && <Check className="size-3.5" aria-label="Ready" />}</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{p.text}</p>
          {p.problem && <p className="mt-1 text-sm font-medium text-red-800">To correct: {p.problem.text} <span className="font-normal text-muted">({p.problem.by}, {fmtDate(p.problem.at)})</span></p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            {d.lawyers.map((l) => {
              const ok = p.ok.includes(l.id);
              return <span key={l.id} className={cx("inline-flex items-center gap-1 text-[13px]", ok ? "font-medium text-green-800" : "text-muted")}>{ok && <Check className="size-3.5" />}{l.name}{ok ? "" : ": not yet"}</span>;
            })}
          </div>
          {act && (wrong ? (
            <ActForm run={checkCandidatePaper} hidden={{ ...hidden, do: "wrong" }} button="Save" tone="danger" onDone={() => setWrong(false)} className="mt-2 flex flex-wrap items-center gap-2" extra={<button type="button" onClick={() => setWrong(false)} className="text-[13px] font-semibold text-teal-700 underline">Cancel</button>}>
              <input name="problem" required autoFocus maxLength={300} aria-label="What must be corrected" placeholder="What must be corrected" className={cx(input, "min-w-52 flex-1")} />
            </ActForm>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {p.mine ? <ActForm run={checkCandidatePaper} hidden={{ ...hidden, do: "undo" }} button="Take my check back" tone="link" className="flex flex-wrap items-center gap-2" />
                : <ActForm run={checkCandidatePaper} hidden={{ ...hidden, do: "ok" }} button={<><Check className="size-4" /> Correct</>} tone="secondary" className="flex flex-wrap items-center gap-2" />}
              {!p.problem && <button type="button" onClick={() => setWrong(true)} className="text-[13px] font-semibold text-red-800 underline">Something is wrong</button>}
            </div>
          ))}
        </div>
      </div>
    </li>
  );
}

export function LegalCandidatePage() {
  const { id } = useParams();
  return id === "new" ? <NewCandidate /> : <CandidatePapers id={id!} />;
}

function NewCandidate() {
  const navigate = useNavigate();
  const { canAdd } = useView("admin.legalelections");
  return (
    <div className="pb-8">
      <AdminTitle title="Add a candidate | Legal Wing" />
      <PageHead title="Add a candidate" sub="The list of papers comes by itself. You can change it on the next page." actions={<Link href={HOME} className={cx(btn, secondary)}>Back to elections</Link>} />
      <LegalTabs />
      <Card className="max-w-4xl">{canAdd ? <CandidateForm onDone={(r) => navigate(`${HOME}/${r.id}`)} onCancel={() => navigate(HOME)} /> : <p className="text-sm">Only legal heads and the founder add candidates.</p>}</Card>
    </div>
  );
}

function CandidatePapers({ id }: { id: string }) {
  const navigate = useNavigate();
  const d = useView("admin.legalcandidate", { id });
  const [edit, setEdit] = useState(false);
  const c = d.c;
  const ready = d.papers.filter((p) => p.ready).length;
  const left = d.papers.length - ready;
  return (
    <div className="pb-8">
      <AdminTitle title={`${c.name} | Legal Wing`} />
      <PageHead eyebrow={c.no} title={c.name} sub={[electionTypes[c.election], placeText(c), states[c.state as StateKey].en].join(" · ")} actions={<>{c.filedAt && <Badge value="verified" label="Filed" />}<Link href={HOME} className={cx(btn, secondary)}>All candidates</Link></>} />
      <LegalTabs />
      {edit ? <Card title="Change the details" className="max-w-4xl"><CandidateForm d={d} onDone={() => setEdit(false)} onCancel={() => setEdit(false)} /></Card> : (
        <div className="grid items-start gap-6 xl:grid-cols-[1.7fr_1fr]">
          <Card title={`Papers (${ready} of ${d.papers.length} ready)`}>
            <p className="rounded-md bg-gold-50 px-4 py-3 text-sm">
              This list is a guide. Compare it with the notice and the forms of this election. A paper this candidate does not need is also marked Correct. From:{" "}
              {d.sources.map((s, i) => <span key={s.url}>{i > 0 && "; "}<a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">{s.name}</a></span>)}.
            </p>
            <ul className="mt-2 divide-y divide-line">{d.papers.map((p) => <PaperRow key={p.id} p={p} d={d} />)}</ul>
          </Card>
          <div className="space-y-6">
            <Card title="Filing">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <p className="font-semibold">{c.lastDay ? `Last day: ${fmtDay(c.lastDay)}` : "No last day written yet"}</p>
                {!c.filedAt && c.lastDay && <DayPill day={c.lastDay} today={dayIST()} />}
              </div>
              {d.waits && <p className={cx("mt-1 text-sm font-medium", d.waits.late ? "text-red-800" : "text-gold-600")}>{d.waits.text}</p>}
              {c.filedAt && <p className="mt-1 text-sm">Marked as filed by {c.filedBy}, {fmtDate(c.filedAt)}.</p>}
              {c.filedAt && c.election !== "local" && <p className="mt-3 rounded-md bg-gold-50 px-4 py-3 text-sm font-semibold">Now the oath: the candidate must take it before the day the papers are examined.</p>}
              <ActForm key={c.filedAt} run={fileLegalCandidate} hidden={{ id: c.id, on: c.filedAt ? "no" : "yes", ...(!d.ready && !c.filedAt && { sure: "yes" }) }} button={c.filedAt ? "Not filed yet" : "Mark as filed"} tone={d.ready && !c.filedAt ? "primary" : "secondary"}
                ask={!d.ready && !c.filedAt ? `${left} paper${left === 1 ? " is" : "s are"} not checked by both lawyers. Mark as filed all the same?` : undefined} className="mt-4 space-y-2" />
            </Card>
            <Card title="People">
              {[{ label: "Candidate", name: c.name, mobile: c.mobile, active: true }, ...[0, 1].map((i) => ({ label: `Lawyer ${i + 1}`, ...(d.lawyers[i] ?? { name: "Nobody yet", mobile: undefined, active: true }) }))].map((p) => (
                <div key={p.label} className="border-b border-line py-2.5 last:border-0">
                  <p className="text-[13px] text-muted">{p.label}</p>
                  <div className="flex flex-wrap items-center gap-x-3"><p className="text-sm font-semibold">{p.name}{!p.active && <span className="font-normal text-red-800"> (login suspended)</span>}</p><CallLink mobile={p.mobile}>{p.mobile}</CallLink></div>
                </div>
              ))}
            </Card>
            {d.manage && !c.filedAt && (
              <Card title={d.lawyers.length < 2 ? "Give to two lawyers" : "Change the lawyers"}>
                {d.staff.length > 1 ? (
                  <ActForm key={d.lawyers.map((l) => l.id).join()} run={giveLegalCandidate} hidden={{ id: c.id }} button="Save" keep tone={d.lawyers.length < 2 ? "primary" : "secondary"}>
                    {(["first", "second"] as const).map((k, i) => <Field key={k} label={`Lawyer ${i + 1}`}><select name={k} required defaultValue={d.lawyers[i]?.id ?? ""} className={wide}><option value="" disabled>Choose</option><StaffOptions staff={d.staff} /></select></Field>)}
                    {d.lawyers.length > 1 && <p className="text-[13px] text-muted">If you change a lawyer, the new one must check every paper.</p>}
                  </ActForm>
                ) : <p className="text-sm text-muted">Two lawyers need a login first. The founder adds them in Team and roles, with the role Lawyer.</p>}
              </Card>
            )}
            {d.manage && (
              <div className="flex flex-wrap items-center gap-5">
                {!c.filedAt && <button type="button" onClick={() => setEdit(true)} className="text-[13px] font-semibold text-teal-700 underline">Change the details or the list</button>}
                <ActForm run={deleteLegalCandidate} hidden={{ id: c.id }} button="Delete" tone="link" ask={`Delete ${c.name} and all the checks for good?`} onDone={() => navigate(HOME)} className="flex items-center gap-2" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
