import { useState } from "react";
import { useSearchParams } from "react-router";
import { ExternalLink, Plus } from "lucide-react";
import { addAnswerStarters, addSocialReply, deleteSocialAnswer, saveSocialAnswer, stepSocialReply } from "@/actions";
import { useView } from "@/lib/api";
import { platformKeys, type Desk } from "@/lib/social";
import { REPLY_HOURS, hoursSince, isWaiting, passedName, passedTo, replyKinds, replyStatus, type ReplyKind } from "@/lib/social-more";
import { platformNames, type Platform } from "@/lib/social-map";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { ActForm, Pill, useNow } from "./legalParts";
import { CopyButton, DeskPick, Marks, MoreHead, MoreNotOn, deskNames, placeName } from "./socialParts";
import { Badge, Card, btn, cx, fmtDate, input, primary, secondary } from "./ui";

type Data = ViewData<"admin.socialreplies">;
type Reply = Data["replies"][number];
type Answer = Data["answers"][number];
const wide = cx(input, "w-full");
/** Ready answers carry {site}, so that a new web address needs no new answers. */
const withSite = (text: string) => text.replaceAll("{site}", location.origin);

export function SocialReplies() {
  const now = useNow("admin.socialreplies");
  const d = useView("admin.socialreplies");
  const [params] = useSearchParams();
  const [adding, setAdding] = useState(!!params.get("new"));
  const [all, setAll] = useState(false);
  const [note, setNote] = useState("");
  const waiting = d.replies.filter(isWaiting);
  const done = d.replies.filter((r) => !isWaiting(r));
  return (
    <div className="pb-8">
      <MoreHead title="Replies" sub="Hard questions that need the party's answer, false news and fake accounts. Easy comments are answered in the app itself." actions={d.on && d.from.length > 0 && !adding && <button type="button" onClick={() => { setAdding(true); setNote(""); }} className={cx(btn, primary)}><Plus className="size-4" /> Write one down</button>} />
      {!d.on ? <MoreNotOn /> : (
        <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0 space-y-6">
            {note && <p role="status" className="rounded-md bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">{note}</p>}
            {adding && <Card title="What did you see?"><NewReply d={d} onDone={(text) => { setAdding(false); setNote(text); }} /></Card>}
            <Card title={`Waiting (${waiting.length})`}>
              {waiting.length ? <ul className="divide-y divide-line">{waiting.map((r) => <Item key={r.id + r.status} r={r} now={now} answers={d.answers} />)}</ul> : <p className="text-sm text-muted">Nothing is waiting.</p>}
            </Card>
            {done.length > 0 && (
              <Card title={`Finished (${done.length})`}>
                <ul className="divide-y divide-line">{done.slice(0, all ? undefined : 5).map((r) => <Item key={r.id + r.status} r={r} now={now} answers={d.answers} />)}</ul>
                {done.length > 5 && !all && <button type="button" onClick={() => setAll(true)} className={cx(btn, secondary, "mt-4")}>Show all</button>}
              </Card>
            )}
          </div>
          <Answers d={d} />
        </div>
      )}
    </div>
  );
}

function NewReply({ d, onDone }: { d: Data; onDone: (note: string) => void }) {
  const [kind, setKind] = useState<ReplyKind | "own">("question");
  const problem = d.answers.find((a) => /grievance/.test(a.te + a.en) && a.approvedAt);
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="What is it">
        {([...Object.entries(replyKinds), ["own", { label: "Somebody's own problem", help: "Private, so it is not written here." }]] as [ReplyKind | "own", { label: string; help: string }][]).map(([k, v]) => (
          <label key={k} className={cx("flex cursor-pointer gap-3 rounded-md border px-4 py-3 text-sm", k === kind ? "border-teal-700 bg-teal-50" : "border-line")}>
            <input type="radio" checked={k === kind} onChange={() => setKind(k)} className="mt-0.5 size-4 shrink-0 accent-teal-700" /><span><b className="block">{v.label}</b><span className="text-[13px] text-muted">{v.help}</span></span>
          </label>
        ))}
      </div>
      {kind === "own" ? (
        <div className="space-y-3 text-sm">
          <p>Send them the link of the party&rsquo;s problem page. They write it there themselves, get a ticket number, and the Grievance desk answers them. Do not ask for a phone number in the comments.</p>
          <p className="break-all rounded-md bg-surface px-3 py-2">{problem ? withSite(problem.te || problem.en) : `${location.origin}/te/grievance`}</p>
          <div className="flex gap-2"><CopyButton text={problem ? withSite(problem.te || problem.en) : `${location.origin}/te/grievance`} /><button type="button" onClick={() => onDone("")} className={cx(btn, secondary)}>Close</button></div>
        </div>
      ) : (
        <ActForm run={addSocialReply} hidden={{ kind, ...(d.from.length === 1 && { place: d.from[0].id }) }} button="Send it" keep onDone={() => onDone(kind === "question" ? "Written down. The answer will show here." : `Sent to the ${passedName[passedTo(kind)!]}.`)} extra={<button type="button" onClick={() => onDone("")} className={cx(btn, secondary)}>Cancel</button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            {d.from.length > 1 && <Field label="On whose account"><select name="place" required defaultValue="" className={wide}><option value="" disabled>Choose</option>{d.from.map((x) => <option key={x.id} value={x.id}>{x.constituency ? `${x.constituency}, ${x.district}` : x.id === "main" ? "Main party" : placeName(x)}</option>)}</select></Field>}
            <Field label="App"><select name="platform" required defaultValue="" className={wide}><option value="" disabled>Choose</option>{platformKeys.map((k: Platform) => <option key={k} value={k}>{platformNames[k]}</option>)}</select></Field>
          </div>
          <Field label="What does it say?" hint="No names or phone numbers of ordinary people."><textarea name="text" required minLength={5} maxLength={1500} rows={3} className={wide} /></Field>
          <Field label={kind === "question" ? "Link, if you can copy it" : "Link"}><input name="url" inputMode="url" autoComplete="off" required={kind !== "question"} maxLength={500} className={wide} /></Field>
        </ActForm>
      )}
    </div>
  );
}

function Item({ r, now, answers }: { r: Reply; now: number; answers: Answer[] }) {
  const [text, setText] = useState(r.answer ?? "");
  const hours = hoursSince(r.createdAt, now);
  const to = passedTo(r.kind);
  const slow = (r.status === "open" || r.status === "check") && hours >= REPLY_HOURS;
  return (
    <li className="space-y-3 py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-64 gap-3 text-sm">
          <Marks list={[r.platform]} className="mt-0.5 size-5" />
          <div className="min-w-0">
            <p className="whitespace-pre-wrap break-words font-medium">{r.text}</p>
            <p className="mt-1 text-[13px] text-muted">{[r.replyNo, r.constituency ?? (r.place === "main" ? "Main party" : deskNames[r.place as Desk]), fmtDate(r.createdAt), r.kind !== "question" && replyKinds[r.kind].label].filter(Boolean).join(" · ")}</p>
            {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-teal-700 underline">Open it <ExternalLink className="size-3.5" /></a>}
          </div>
        </div>
        <span className="flex flex-wrap gap-2">{slow && <Pill tone="red">{hours} hours</Pill>}<Badge value={replyStatus[r.status].badge} label={r.status === "passed" && to ? `With the ${passedName[to]}` : replyStatus[r.status].label} /></span>
      </div>
      {r.note && <p className="rounded-md bg-surface px-3 py-2 text-sm"><b>{to ? passedName[to] : "Note"}:</b> {r.note}</p>}
      {r.mayAnswer ? (
        <ActForm run={stepSocialReply} hidden={{ id: r.id, step: "answer" }} button={r.status === "check" ? "Approve this answer" : "Save the answer"} keep extra={r.mayClose && <CloseIt id={r.id} />}>
          <Field label={r.status === "check" ? "Answer to approve. You may change it" : "Our answer"}><textarea name="answer" required maxLength={1500} rows={3} value={text} onChange={(e) => setText(e.target.value)} className={wide} /></Field>
          {answers.some((a) => a.approvedAt) && (
            <label className="flex flex-wrap items-center gap-2 text-[13px] text-muted">Start from a ready answer
              <select value="" onChange={(e) => { const a = answers.find((x) => x.id === e.target.value); if (a) setText(withSite(a.te || a.en)); }} className={cx(input, "min-w-0 flex-1")}><option value="">Choose</option>{answers.filter((a) => a.approvedAt).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>
            </label>
          )}
        </ActForm>
      ) : r.answer && <p className="whitespace-pre-wrap break-words rounded-md bg-teal-50 px-3 py-2 text-sm">{r.answer}</p>}
      {r.mayPost && <div className="flex flex-wrap gap-2"><CopyButton text={r.answer ?? ""} label="Copy the answer" /><ActForm run={stepSocialReply} hidden={{ id: r.id, step: "done" }} button="I posted it" /></div>}
      {r.log.length > 1 && <details className="text-[13px] text-muted"><summary className="cursor-pointer">What happened</summary><ul className="mt-1 space-y-0.5">{r.log.map((l, i) => <li key={i}>{l.text} {l.by}, {fmtDate(l.at)}</li>)}</ul></details>}
    </li>
  );
}

/** A second button inside the answer's form, so it does not send that form. */
function CloseIt({ id }: { id: string }) {
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className={cx(btn, secondary)} onClick={async () => {
        if (!window.confirm("Close it without an answer?")) return;
        const fd = new FormData();
        fd.set("id", id);
        fd.set("step", "close");
        const r = await stepSocialReply(fd).catch(() => ({ error: "It could not be closed. Try again." }));
        if (r && "error" in r) setError(r.error);
      }}>No answer needed</button>
      {error && <span role="alert" className="text-sm text-red-800">{error}</span>}
    </>
  );
}

/* ---------- ready answers ---------- */

function Answers({ d }: { d: Data }) {
  const [open, setOpen] = useState("");
  const [lang, setLang] = useState<"te" | "en">("te");
  return (
    <Card title="Ready answers" actions={<div className="flex gap-1" role="group" aria-label="Language">{(["te", "en"] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={cx("min-h-8 rounded-md px-3 text-[13px] font-medium", lang === l ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>{l === "te" ? "Telugu" : "English"}</button>)}</div>}>
      {d.answers.length ? (
        <ul className="divide-y divide-line">
          {d.answers.map((a) => (
            <li key={a.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
              {open === a.id ? <AnswerForm d={d} a={a} onDone={() => setOpen("")} /> : (
                <>
                  <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">{a.title}{!a.approvedAt && <Pill tone="gold">Not approved</Pill>}</p>
                  <p lang={lang} className="whitespace-pre-wrap break-words text-sm leading-relaxed">{withSite(a[lang]) || <span className="text-muted">Not written in this language.</span>}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyButton text={withSite(a[lang])} disabled={!a.approvedAt || !a[lang]} />
                    {a.mayEdit && <button type="button" onClick={() => setOpen(a.id)} className={cx(btn, secondary)}>{a.mayApprove && !a.approvedAt ? "Read and approve" : "Change"}</button>}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No ready answers yet.{d.approves.length > 0 && " Start with five first drafts, then read and approve each one."}</p>}
      {d.desks.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          {open === "new" ? <AnswerForm d={d} onDone={() => setOpen("")} /> : (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setOpen("new")} className={cx(btn, secondary)}><Plus className="size-4" /> New answer</button>
              {!d.answers.length && d.approves.length > 0 && <ActForm run={() => addAnswerStarters()} button="Add the first drafts" tone="secondary" />}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function AnswerForm({ d, a, onDone }: { d: Data; a?: Answer; onDone: () => void }) {
  const [from, setFrom] = useState<Desk>(a?.from ?? d.desks[0]);
  const head = d.approves.includes(from);
  return (
    <div className="space-y-3">
      <ActForm run={saveSocialAnswer} hidden={{ ...(a && { id: a.id }), from }} button={head ? "Save and approve" : "Save for approval"} keep onDone={onDone} extra={<button type="button" onClick={onDone} className={cx(btn, secondary)}>Cancel</button>}>
        {!a && <DeskPick list={d.desks} name="team" value={from} onChange={setFrom} />}
        <Field label="The question"><input name="title" required minLength={3} maxLength={120} defaultValue={a?.title} className={wide} /></Field>
        <Field label="Answer in Telugu"><textarea name="te" lang="te" rows={3} maxLength={1500} defaultValue={a?.te} className={wide} /></Field>
        <Field label="Answer in English"><textarea name="en" lang="en" rows={3} maxLength={1500} defaultValue={a?.en} className={wide} /></Field>
        <p className="text-[13px] text-muted">{"{site}"} becomes the website&rsquo;s address.{!head && " A changed answer must be approved again."}</p>
      </ActForm>
      {a?.mayApprove && <ActForm run={deleteSocialAnswer} hidden={{ id: a.id }} ask="Delete this answer?" tone="link" button="Delete it" onDone={onDone} />}
    </div>
  );
}
