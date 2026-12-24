import { useActionState, useState, type ReactNode } from "react";
import { Check, Minus, X } from "lucide-react";
import type { Review } from "@server/verification";
import type { VerifyResult } from "@server/actions/verification";
import { recordCheck, askMember, correctMember, decideMember, reopenMember, markTold } from "@/actions";
import { askReasons, checkSteps, rejectReasons, statusMessage } from "@/lib/verification";
import { whatsappShare } from "@/lib/referral";
import { PhotoCheck, photoUrl } from "./MemberPhoto";
import Link from "@/components/Link";
import { Badge, btn, cx, fmtDate, input, primary, secondary } from "./ui";

type Act = (prev: VerifyResult, fd: FormData) => Promise<VerifyResult>;
const small = "min-h-8 px-3 py-1 text-xs";
const danger = "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100";

/** A form for one step of the process. Shows what went wrong; tells the page when it worked. */
function StepForm({ id, act, onDone, className, children }: { id: string; act: Act; onDone?: (text: string) => void; className?: string; children: ReactNode }) {
  const [state, action, pending] = useActionState(async (prev: VerifyResult, fd: FormData) => {
    try {
      const r = await act(prev, fd);
      if (r?.ok) onDone?.(r.ok);
      return r;
    } catch {
      return { error: "This was not saved. Check your connection and try again." };
    }
  }, null);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <fieldset disabled={pending} className={cx("min-w-0", className)}>{children}</fieldset>
      {state?.error && <p role="alert" className="mt-2 text-[13px] font-medium text-red-700">{state.error}</p>}
    </form>
  );
}

/** Small marks for the four checks, for the list. */
export function StepDots({ r }: { r: Review }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {checkSteps.map((s) => {
        const st = r.steps[s.key];
        const word = { passed: "passed", failed: "problem", open: "to do", none: "not given" }[st];
        return (
          <li key={s.key} className={cx("rounded-full border px-2 py-0.5 text-[12px]", st === "passed" ? "border-green-200 bg-green-50 text-green-700" : st === "failed" ? "border-red-200 bg-red-50 text-red-700" : "border-line text-muted")}>
            {s.title}: {word}
          </li>
        );
      })}
    </ul>
  );
}

/** Everything needed to verify one member: checks, decision, telling them, and the history. The member page shows the photo by itself, so only the desk (`onDesk`) shows it here. */
export default function VerifyPanel({ r, onDone, onDesk = false }: { r: Review; onDone?: (text: string) => void; onDesk?: boolean }) {
  const [mode, setMode] = useState<"" | "ask" | "reject" | "correct" | "reopen">("");
  const undecided = r.status === "pending" || r.status === "needs_info";
  const done = (text: string) => {
    setMode("");
    onDone?.(text);
  };
  const toggle = (m: typeof mode) => setMode(mode === m ? "" : m);

  return (
    <div className="space-y-5 text-sm">
      {r.status !== "pending" && (
        <div className="rounded-md bg-paper p-3">
          <p><Badge value={r.status} /> {r.decidedBy && <span className="text-muted">by {r.decidedBy}, {fmtDate(r.decidedAt)}</span>}</p>
          {r.reason && <p className="mt-2">{r.reason}</p>}
          {!r.log.length && <p className="mt-2 text-muted">Decided before the step-by-step checks, so there is no record of each one.</p>}
        </div>
      )}

      {r.untold && (
        <div className="rounded-md border border-gold-500/40 bg-gold-50 p-3">
          <p className="font-semibold">{r.status === "needs_info" ? "Now ask the member" : "Now tell the member"}</p>
          {r.canContact ? (
            <>
              <p className="mt-2 whitespace-pre-line text-[13px]">{statusMessage(r, window.location.origin)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={whatsappShare(statusMessage(r, window.location.origin), `91${r.mobile}`)} target="_blank" rel="noopener noreferrer" className={cx(btn, primary, small)}>Open in WhatsApp</a>
                <StepForm id={r.id} act={markTold} onDone={onDone}><button className={cx(btn, secondary, small)}>I have sent it</button></StepForm>
              </div>
            </>
          ) : <p className="mt-1 text-muted">A coordinator has to send the message, because your role does not see phone numbers.</p>}
        </div>
      )}
      {r.toldAt && r.status !== "pending" && <p className="text-muted">Told by {r.toldBy}, {fmtDate(r.toldAt)}</p>}

      {undecided && onDesk && r.photoNew && <PhotoCheck id={r.id} name={r.name} photo={r.photo} photoNew={r.photoNew} onDone={(text) => onDone?.(text)} />}
      {undecided && onDesk && !r.photoNew && r.photo && <img src={photoUrl(r.photo.id)} alt={`Photo of ${r.name}`} className="size-20 rounded-full object-cover ring-1 ring-line" />}

      {undecided && (
        <ol className="divide-y divide-line rounded-md border border-line">
          {checkSteps.map((s) => {
            const st = r.steps[s.key];
            const c = r.checks[s.key];
            const locked = s.key === "mobile" && !r.canContact;
            return (
              <li key={s.key} className="flex gap-3 p-3">
                <span aria-hidden className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border", st === "passed" ? "border-green-600 bg-green-600 text-white" : st === "failed" ? "border-red-600 bg-red-600 text-white" : "border-line text-muted")}>
                  {st === "passed" ? <Check className="size-3.5" /> : st === "failed" ? <X className="size-3.5" /> : st === "none" ? <Minus className="size-3.5" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.title}</p>
                  {s.key === "mobile" && <p>{r.mobile}{r.canContact && <> · <a href={`tel:+91${r.mobile}`} className="font-semibold text-teal-700 underline">Call</a> · <a href={`https://wa.me/91${r.mobile}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">WhatsApp</a></>}</p>}
                  {s.key === "details" && <p>{r.name} · born {r.dob || "not given"}{r.age !== undefined && ` (${r.age} years)`} · {r.place}</p>}
                  {s.key === "voterId" && (r.epic
                    ? <p>{r.epic} · <a href="https://electoralsearch.eci.gov.in/" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">Open ECI electoral search</a></p>
                    : <p className="text-muted">{r.voterIdRequired ? "No voter ID given. Ask the member for it: it is compulsory." : "No voter ID given. It is optional, so this does not stop verification."}</p>)}
                  {s.key === "duplicate" && (r.duplicates.length
                    ? <ul>{r.duplicates.map((d) => (
                        <li key={d.memberNo}>{d.id ? <Link href={`/admin/members/${d.id}`} className="font-semibold text-teal-700 underline">{d.name}</Link> : "Someone outside your area"} ({d.memberNo}, {d.status.replace("_", " ")}): same {d.sameEpic ? "voter ID" : "name and date of birth"}</li>
                      ))}</ul>
                    : <p className="text-muted">No other record has this voter ID, or this name and date of birth.</p>)}
                  {c && st !== "open" && <p className="mt-1 text-[13px] text-muted">{c.result === "passed" ? s.pass : s.fail} · {c.by}, {fmtDate(c.at)}{c.note && ` · ${c.note}`}</p>}
                  {st === "open" && !(s.key === "voterId" && !r.epic) && (
                    <>
                      <p className="mt-1 text-[13px] text-muted">{locked ? "A coordinator does this one, because your role does not see phone numbers." : s.how}</p>
                      {!locked && (
                        <StepForm id={r.id} act={recordCheck} className="mt-2 flex flex-wrap gap-2">
                          <input type="hidden" name="step" value={s.key} />
                          <input name="note" aria-label={`Note about ${s.title.toLowerCase()}`} placeholder="Note (optional)" onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} className={cx(input, "min-h-8 min-w-32 flex-1 py-1 text-xs")} />
                          <button name="result" value="passed" className={cx(btn, primary, small)}>{s.pass}</button>
                          <button name="result" value="failed" className={cx(btn, danger, small)}>{s.fail}</button>
                        </StepForm>
                      )}
                    </>
                  )}
                  {(c || (s.key === "mobile" && st === "passed")) && st !== "open" && !locked && (
                    <StepForm id={r.id} act={recordCheck}>
                      <input type="hidden" name="step" value={s.key} />
                      <button name="result" value="undo" className="mt-1 text-[12px] font-semibold text-teal-700 underline">Check again</button>
                    </StepForm>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {undecided ? (
        <div>
          <div className="flex flex-wrap gap-2">
            <StepForm id={r.id} act={decideMember} onDone={done}>
              <button name="decision" value="verified" disabled={!r.clear} className={cx(btn, primary)}>Verify</button>
            </StepForm>
            <button type="button" aria-expanded={mode === "correct"} onClick={() => toggle("correct")} className={cx(btn, secondary)}>{r.status === "needs_info" ? "The member answered" : "Correct details"}</button>
            <button type="button" aria-expanded={mode === "ask"} onClick={() => toggle("ask")} className={cx(btn, "border border-gold-500/40 bg-gold-50 text-ink hover:bg-gold-100")}>{r.status === "needs_info" ? "Ask again" : "Ask for information"}</button>
            <button type="button" aria-expanded={mode === "reject"} onClick={() => toggle("reject")} className={cx(btn, danger)}>Reject</button>
          </div>
          {!r.clear && <p className="mt-2 text-[13px] text-muted">Verify opens when every check above has passed.</p>}
        </div>
      ) : (
        <button type="button" aria-expanded={mode === "reopen"} onClick={() => toggle("reopen")} className={cx(btn, secondary)}>Reopen the check</button>
      )}

      {mode === "ask" && (
        <StepForm id={r.id} act={askMember} onDone={done} className="space-y-3 rounded-md border border-line p-4">
          <p className="font-semibold">What do you need from {r.name}?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.entries(askReasons).map(([k, x]) => <label key={k} className="flex items-center gap-2"><input type="checkbox" name="reasons" value={k} className="size-4 accent-teal-700" />{x.label}</label>)}
          </div>
          <input name="ask" maxLength={300} aria-label="Your own words" placeholder="Your own words (goes in the message to the member)" className={cx(input, "w-full")} />
          <button className={cx(btn, primary)}>Save and prepare the message</button>
        </StepForm>
      )}
      {mode === "correct" && (
        <StepForm id={r.id} act={correctMember} onDone={done} className="space-y-3 rounded-md border border-line p-4">
          <p className="font-semibold">Write the details as they should be</p>
          <label className="block">Full name<input name="name" required defaultValue={r.name} className={cx(input, "mt-1 w-full")} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">Date of birth<input name="dob" type="date" required defaultValue={r.dob} className={cx(input, "mt-1 w-full")} /></label>
            <label className="block">Voter ID<input name="epic" defaultValue={r.epic} placeholder="ABC1234567" className={cx(input, "mt-1 w-full uppercase")} /></label>
          </div>
          <input name="note" aria-label="Note" placeholder="What the member said (optional, for the team)" className={cx(input, "w-full")} />
          <p className="text-[13px] text-muted">Checks of anything you change start again.</p>
          <button className={cx(btn, primary)}>{r.status === "needs_info" ? "Save and check again" : "Save"}</button>
        </StepForm>
      )}
      {mode === "reject" && (
        <StepForm id={r.id} act={decideMember} onDone={done} className="space-y-3 rounded-md border border-line p-4">
          <label className="block font-semibold">Why is {r.name} rejected?
            <select name="reason" required defaultValue="" className={cx(input, "mt-1 w-full font-normal")}>
              <option value="" disabled>Choose a reason</option>
              {Object.entries(rejectReasons).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}
            </select>
          </label>
          <input name="note" aria-label="Note for the team" placeholder="Note for the team (not sent to the member)" className={cx(input, "w-full")} />
          <button name="decision" value="rejected" className={cx(btn, danger)}>Reject this member</button>
        </StepForm>
      )}
      {mode === "reopen" && (
        <StepForm id={r.id} act={reopenMember} onDone={done} className="space-y-3 rounded-md border border-line p-4">
          <p>{r.status === "verified" ? "They stop being a verified member until the checks are done again, and their card can't be downloaded meanwhile." : "They go back to the desk and every check starts again."}</p>
          <input name="note" required aria-label="Why" placeholder="Why are you reopening this?" className={cx(input, "w-full")} />
          <button className={cx(btn, primary)}>Reopen</button>
        </StepForm>
      )}

      {r.log.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-teal-800">History ({r.log.length})</summary>
          <ol className="mt-3 space-y-2 border-l border-line pl-4">
            {r.log.map((e, i) => (
              <li key={i}>
                <p>{e.text}{e.note && <span className="text-muted"> · {e.note}</span>}</p>
                <p className="text-[12px] text-muted">{e.by} · {fmtDate(e.at)}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
