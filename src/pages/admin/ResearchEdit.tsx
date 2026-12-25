import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { PenLine, Plus, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { deleteResearch, saveResearch } from "@/actions";
import { areaKeys, findingKeys, findingKinds, researchAreas, type FindingKind, type ResearchArea } from "@/content/scripts";
import { useView } from "@/lib/api";
import type { Finding, ResearchFields, ResearchStatus } from "@/lib/types";
import { BothText, Field, NewerSaved, Questions, SaveBar } from "./deskParts";
import { NOT_SAVED, fmtDay, researchStatus } from "./deskWords";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";
import { useLeaveGuard } from "./useLeaveGuard";

const none = { te: "", en: "" };
const newFinding = (): Finding => ({ id: crypto.randomUUID(), kind: "number", text: none, source: "", url: "", asOf: "", checked: false });
const blank = (): ResearchFields => ({ title: "", question: "", area: "farmers", place: "", due: "", summary: none, findings: [newFinding()], questions: [], notes: "" });
const fieldsOf = ({ title, question, area, place, due, summary, findings, questions, notes }: ResearchFields): ResearchFields => ({ title, question, area, place, due, summary, findings, questions, notes });

export default function ResearchEdit() {
  const { id } = useParams();
  const data = useView("admin.research", { id });
  const [round, setRound] = useState(0);
  return <Editor key={`${id}:${round}`} {...data} reload={() => setRound(round + 1)} />;
}

function Editor({ research, canWrite, canApprove, canScript, usedIn, mine, reload }: ReturnType<typeof useView<"admin.research">> & { reload: () => void }) {
  const navigate = useNavigate();
  const [f, setF] = useState<ResearchFields>(() => (research ? fieldsOf(research) : blank()));
  const [base, setBase] = useState(research?.updatedAt ?? "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");
  useLeaveGuard(dirty);

  // A new one gets its own address once it is saved.
  useEffect(() => {
    if (savedId && !research) navigate(`/admin/research/${savedId}`, { replace: true });
  }, [savedId, research, navigate]);

  const status = research?.status;
  const locked = !canWrite || (status === "ready" && !canApprove);
  const set = (part: Partial<ResearchFields>) => {
    setF({ ...f, ...part });
    setDirty(true);
    setError("");
  };
  const setFinding = (id: string, part: Partial<Finding>) => set({ findings: f.findings.map((x) => (x.id === id ? { ...x, ...part } : x)) });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value as ResearchStatus;
    setBusy(true);
    setError("");
    try {
      const r = await saveResearch(research?.id ?? null, f, next || "working", base);
      if (!r) return;
      if (!r.ok) return setError(r.error);
      setBase(r.updatedAt);
      setDirty(false);
      setSavedId(r.id);
    } catch {
      setError(NOT_SAVED);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!research || !window.confirm(`Delete ${research.refNo}? It cannot be brought back.`)) return;
    setDirty(false);
    const r = await deleteResearch(research.id).catch(() => ({ error: "It could not be deleted. Try again." }));
    if (r?.error) setError(r.error);
  };
  const canDelete = research && (canApprove || (canWrite && status !== "ready") || (mine && status === "asked"));

  return (
    <div className="pb-8">
      <AdminTitle title={research?.refNo ?? "New research"} />
      <PageHead
        eyebrow={research?.refNo}
        title={research?.title || "New research"}
        sub={research?.askedBy ? `Asked for by ${research.askedBy}${research.due ? `, needed by ${fmtDay(research.due)}` : ""}.` : "One subject at a time. Each finding needs its own source."}
        actions={
          <>
            {status && <Badge value={researchStatus[status].badge} label={researchStatus[status].label} />}
            {status === "ready" && canScript && <Link href={`/admin/scripts?research=${research!.id}`} className={cx(btn, primary)}><PenLine className="size-4" /> Write a script from this</Link>}
            <Link href="/admin/research" className="font-semibold text-teal-700">← Research</Link>
          </>
        }
      />
      {research && base !== research.updatedAt && !busy && <NewerSaved onLoad={reload} />}
      {status === "ready" && <p className="mb-4 rounded-md bg-teal-50 px-4 py-3 text-sm text-teal-900">Approved by {research?.approvedBy}. Script writers can use every finding here.{canApprove ? " If you change one, the scripts that use it are marked to be checked." : canWrite ? " To change it, ask the founder or a state coordinator to send it back to you." : ""}</p>}
      {!canWrite && status !== "ready" && <p className="mb-4 rounded-md bg-gold-50 px-4 py-3 text-sm">The Research Team has your request. The findings show here once they are approved.</p>}
      <form onSubmit={submit} className="max-w-5xl space-y-5">
        <fieldset disabled={locked || busy} className="min-w-0 space-y-5">
          <Card title="Subject" bodyClassName="grid gap-4 md:grid-cols-2">
            <Field label="Subject" className="md:col-span-2"><input required value={f.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Unpaid crop loss claims in Guntur district" className={cx(input, "block w-full")} /></Field>
            <Field label="What do we need to know?" className="md:col-span-2"><textarea value={f.question} rows={3} maxLength={2000} onChange={(e) => set({ question: e.target.value })} className={cx(input, "block w-full")} /></Field>
            <Field label="Issue"><select value={f.area} onChange={(e) => set({ area: e.target.value as ResearchArea })} className={cx(input, "block w-full")}>{areaKeys.map((k) => <option key={k} value={k}>{researchAreas[k]}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Place"><input value={f.place} maxLength={120} onChange={(e) => set({ place: e.target.value })} placeholder="State, district or village" className={cx(input, "block w-full")} /></Field>
              <Field label="Needed by"><input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} className={cx(input, "block w-full")} /></Field>
            </div>
          </Card>
          {(canWrite || status === "ready") && (
            <>
              <Card title="The answer in short" bodyClassName="space-y-2">
                <p className="text-[13px] text-muted">Two to five sentences that a busy speaker can read in a minute.</p>
                <BothText label="The answer in short" value={f.summary} onChange={(summary) => set({ summary })} rows={5} max={3000} />
              </Card>
              <Card title={`Findings (${f.findings.length})`} bodyClassName="space-y-4">
                <p className="text-[13px] text-muted">One number, fact or quote in each, written the way it can be spoken. Script writers add them to a script one by one, and the source goes along.</p>
                {f.findings.map((x, i) => (
                  <section key={x.id} aria-label={`Finding ${i + 1}`} className="space-y-3 rounded-lg border border-line bg-surface p-4">
                    <div className="flex items-center gap-3">
                      <h3 className="flex-1 text-sm font-semibold">Finding {i + 1}</h3>
                      <select value={x.kind} onChange={(e) => setFinding(x.id, { kind: e.target.value as FindingKind })} aria-label={`Kind of finding ${i + 1}`} className={cx(input, "min-h-9 py-1")}>{findingKeys.map((k) => <option key={k} value={k}>{findingKinds[k]}</option>)}</select>
                      {!locked && <button type="button" aria-label={`Remove finding ${i + 1}`} onClick={() => set({ findings: f.findings.filter((y) => y.id !== x.id) })} className="rounded-md p-2 text-muted hover:bg-white hover:text-red-700"><X className="size-5" /></button>}
                    </div>
                    <BothText label={`Finding ${i + 1}`} value={x.text} onChange={(text) => setFinding(x.id, { text, checked: false })} rows={3} max={1500} />
                    <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                      <label className="block text-[13px] text-muted">Source<input value={x.source} maxLength={300} onChange={(e) => setFinding(x.id, { source: e.target.value, checked: false })} placeholder="Report, order, department or newspaper, with page or number" className={cx(input, "mt-0.5 block w-full")} /></label>
                      <label className="block text-[13px] text-muted">True as of<input value={x.asOf} maxLength={60} onChange={(e) => setFinding(x.id, { asOf: e.target.value })} placeholder="e.g. 2025-26" className={cx(input, "mt-0.5 block w-full")} /></label>
                      <label className="block text-[13px] text-muted md:col-span-2">Web address, if it has one<input value={x.url} maxLength={1000} onChange={(e) => setFinding(x.id, { url: e.target.value, checked: false })} placeholder="https://…" className={cx(input, "mt-0.5 block w-full")} /></label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={x.checked} onChange={(e) => setFinding(x.id, { checked: e.target.checked })} className="accent-teal-800" /> I opened the source and it says this</label>
                      {/^https?:\/\/\S+$/.test(x.url) && <a href={x.url} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-teal-700">Open the source ↗</a>}
                    </div>
                  </section>
                ))}
                {!locked && f.findings.length < 60 && <button type="button" onClick={() => set({ findings: [...f.findings, newFinding()] })} className={cx(btn, secondary)}><Plus className="size-4" /> Add a finding</button>}
              </Card>
              <Card title="Questions they may ask" bodyClassName="space-y-3">
                <p className="text-[13px] text-muted">What reporters or other parties may ask about this, and what we can truthfully answer.</p>
                <Questions value={f.questions} onChange={(questions) => set({ questions })} locked={locked} />
              </Card>
            </>
          )}
          {canWrite && <Card title="Notes for the Research Team"><textarea value={f.notes} rows={4} maxLength={6000} onChange={(e) => set({ notes: e.target.value })} aria-label="Notes for the Research Team" placeholder="Whom you called, what is still open, what did not match" className={cx(input, "block w-full")} /></Card>}
        </fieldset>
        {usedIn.length > 0 && <Card title="Scripts">{usedIn.map((s) => <Link key={s.id} href={`/admin/scripts/${s.id}`} className="block py-1 text-sm font-semibold text-teal-800 hover:underline">{s.refNo} · {s.title}</Link>)}</Card>}
        {!locked ? (
          <SaveBar error={error} note={dirty ? "Not saved yet" : research && `Saved ${fmtDate(research.updatedAt)}`}>
            {status === "ready" ? (
              <>
                <button value="ready" disabled={busy} className={cx(btn, primary)}>{busy ? "Saving…" : "Save changes"}</button>
                <button value="working" disabled={busy} className={cx(btn, secondary)}>Send back to the researcher</button>
              </>
            ) : (
              <>
                <button value="working" disabled={busy} className={cx(btn, secondary)}>{busy ? "Saving…" : status === "review" && canApprove ? "Send back to the researcher" : status === "asked" ? "Take it up and save" : "Save"}</button>
                {canApprove ? <button value="ready" disabled={busy} className={cx(btn, primary)}>Approve for scripts</button> : <button value="review" disabled={busy} className={cx(btn, primary)}>{status === "review" ? "Save, still waiting for approval" : "Send for approval"}</button>}
              </>
            )}
          </SaveBar>
        ) : error && <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
      </form>
      {canDelete && <button type="button" onClick={() => void remove()} className={cx(btn, "mt-5 border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>{mine && !canWrite ? "Withdraw the request" : "Delete this research"}</button>}
    </div>
  );
}
