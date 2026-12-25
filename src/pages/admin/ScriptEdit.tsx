import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, Copy, FileDown, Plus, TriangleAlert, X } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { deleteScript, saveScript } from "@/actions";
import { occasionKeys, occasions, speakerKeys, speakerKinds, type OccasionKey, type ScriptLang, type SpeakerKind } from "@/content/scripts";
import { approvalChecks, templates } from "@/content/scriptTemplates";
import { useView } from "@/lib/api";
import { fmtMinutes, langsOf, linkState, sectionMinutes, sectionWarnings, findingUse } from "@/lib/scripts";
import type { Finding, LikelyQuestion, ScriptFields, ScriptSection, ScriptStatus, UsedFinding } from "@/lib/types";
import { Field, NewerSaved, Questions, SaveBar, type TextLang } from "./deskParts";
import { NOT_SAVED, scriptStatus } from "./deskWords";
import { downloadScript } from "./docs/scriptLetter";
import ScriptResearch, { type LibraryItem } from "./ScriptResearch";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary } from "./ui";
import { useLeaveGuard } from "./useLeaveGuard";

const none = { te: "", en: "" };
const langNames: Record<ScriptLang, string> = { te: "Telugu", en: "English", both: "Both" };
const iconBtn = "rounded-md p-2 text-muted hover:bg-teal-50 hover:text-ink disabled:opacity-30";

function fromTemplate(key: string | null): ScriptFields {
  const t = templates.find((x) => x.key === key) ?? templates[templates.length - 1];
  return {
    title: "", occasion: t.occasion, speakerKind: t.speakerKind, speaker: "", place: "", audience: "", message: "", avoid: "", date: "", lang: "te",
    sections: t.sections.map((s) => ({ id: crypto.randomUUID(), heading: s.heading, hint: s.hint, minutes: s.minutes, text: s.start, uses: [] })),
    questions: [], notes: "",
  };
}
const fieldsOf = ({ title, occasion, speakerKind, speaker, place, audience, message, avoid, date, lang, sections, questions, notes }: ScriptFields): ScriptFields => ({ title, occasion, speakerKind, speaker, place, audience, message, avoid, date, lang, sections, questions, notes });

export default function ScriptEdit() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const data = useView("admin.script", { id, copy: sp.get("copy") ?? undefined });
  const [round, setRound] = useState(0);
  return <Editor key={`${id}:${sp}:${round}`} {...data} template={sp.get("template")} research={sp.get("research") ?? ""} reload={() => setRound(round + 1)} />;
}

type Props = ReturnType<typeof useView<"admin.script">> & { template: string | null; research: string; reload: () => void };

function Editor({ script, copyOf, canApprove, library, notReady, asked, letterhead, template, research, reload }: Props) {
  const navigate = useNavigate();
  const [f, setF] = useState<ScriptFields>(() => (script ? fieldsOf(script) : copyOf ? { ...fieldsOf(copyOf), title: `${copyOf.title} (copy)`, date: "" } : fromTemplate(template)));
  const [base, setBase] = useState(script?.updatedAt ?? "");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");
  const [active, setActive] = useState(() => (f.sections.find((s) => !s.text.te && !s.text.en) ?? f.sections[0]).id);
  // Where the writer last had the cursor, so that a finding goes in there.
  const caret = useRef<{ id: string; lang: TextLang; at: number } | null>(null);
  useLeaveGuard(dirty);
  useEffect(() => {
    if (savedId && !script) navigate(`/admin/scripts/${savedId}`, { replace: true });
  }, [savedId, script, navigate]);

  const status = script?.status;
  const locked = status === "approved" && !canApprove;
  const langs = langsOf(f);
  const change = (fn: (old: ScriptFields) => ScriptFields) => {
    setF(fn);
    setDirty(true);
    setError("");
  };
  const set = (part: Partial<ScriptFields>) => change((old) => ({ ...old, ...part }));
  const setSection = (id: string, fn: (s: ScriptSection) => ScriptSection) => change((old) => ({ ...old, sections: old.sections.map((s) => (s.id === id ? fn(s) : s)) }));
  const move = (i: number, by: number) => {
    const next = [...f.sections];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set({ sections: next });
  };
  const target = f.sections.find((s) => s.id === active) ?? f.sections[0];

  const addFinding = (r: LibraryItem, x: Finding) => {
    const c = caret.current;
    setSection(target.id, (s) => {
      const text = { ...s.text };
      for (const l of langs) {
        // A script in one language still gets a finding written only in the other, to be translated.
        const words = x.text[l] || (langs.length === 1 ? x.text[l === "te" ? "en" : "te"] : "");
        if (!words) continue;
        const at = c && c.id === s.id && c.lang === l ? Math.min(c.at, text[l].length) : text[l].length;
        const before = text[l].slice(0, at);
        const after = text[l].slice(at);
        text[l] = before + (before && !/\s$/.test(before) ? " " : "") + words + (after && !/^\s/.test(after) ? " " : "") + after;
      }
      const uses = s.uses.some((u) => u.researchId === r.id && u.findingId === x.id) ? s.uses : [...s.uses, findingUse(r, x)];
      return { ...s, text, uses };
    });
    caret.current = null;
  };
  const addQuestions = (list: LikelyQuestion[]) => change((old) => ({ ...old, questions: [...old.questions, ...list.filter((x) => !old.questions.some((y) => y.q === x.q))].slice(0, 40) }));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value as ScriptStatus;
    setBusy(true);
    setError("");
    try {
      const r = await saveScript(script?.id ?? null, f, next || "draft", base);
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
    if (!script || !window.confirm(`Delete ${script.refNo}? It cannot be brought back.`)) return;
    setDirty(false);
    const r = await deleteScript(script.id).catch(() => ({ error: "It could not be deleted. Try again." }));
    if (r?.error) setError(r.error);
  };

  const total = f.sections.reduce((n, s) => n + sectionMinutes(s, f.lang), 0);
  const planned = f.sections.reduce((n, s) => n + s.minutes, 0);

  return (
    <div className="pb-8">
      <AdminTitle title={script?.refNo ?? "New script"} />
      <PageHead
        eyebrow={script?.refNo}
        title={script?.title || (copyOf ? `Copy of ${copyOf.refNo}` : "New script")}
        sub={script ? `Written by ${script.createdBy}.${script.approvedBy ? ` Approved by ${script.approvedBy}.` : ""}` : templates.find((x) => x.key === template)?.about || "Write in Telugu, English or both. Add findings from the research, so that every number has its proof."}
        actions={
          <>
            {status && <Badge value={scriptStatus[status].badge} label={scriptStatus[status].label} />}
            {script && <Link href={`/admin/scripts/new?copy=${script.id}`} className={cx(btn, secondary)}><Copy className="size-4" /> Make a copy</Link>}
            <Link href="/admin/scripts" className="font-semibold text-teal-700">← Script writing</Link>
          </>
        }
      />
      {script && base !== script.updatedAt && !busy && <NewerSaved onLoad={reload} />}
      {locked && <p className="mb-4 rounded-md bg-teal-50 px-4 py-3 text-sm text-teal-900">This script is approved. Ask the founder or a state coordinator to send it back to you, or make a copy.</p>}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0">
          <form onSubmit={submit} className="space-y-5">
            <fieldset disabled={locked || busy} className="min-w-0 space-y-5">
              <Card title="About the script" bodyClassName="grid gap-4 md:grid-cols-2">
                <Field label="Title" className="md:col-span-2"><input required value={f.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Press meet on crop insurance, Guntur" className={cx(input, "block w-full")} /></Field>
                <Field label="Occasion"><select value={f.occasion} onChange={(e) => set({ occasion: e.target.value as OccasionKey })} className={cx(input, "block w-full")}>{occasionKeys.map((k) => <option key={k} value={k}>{occasions[k].en}</option>)}</select></Field>
                <Field label="Who speaks"><select value={f.speakerKind} onChange={(e) => set({ speakerKind: e.target.value as SpeakerKind })} className={cx(input, "block w-full")}>{speakerKeys.map((k) => <option key={k} value={k}>{speakerKinds[k]}</option>)}</select></Field>
                <Field label="Name and post of the speaker" hint="Printed on the script. Leave empty to print no name."><input value={f.speaker} maxLength={120} onChange={(e) => set({ speaker: e.target.value })} className={cx(input, "block w-full")} /></Field>
                <Field label="Audience" hint="Who listens, and about how many."><input value={f.audience} maxLength={200} onChange={(e) => set({ audience: e.target.value })} className={cx(input, "block w-full")} /></Field>
                <Field label="Place"><input value={f.place} maxLength={160} onChange={(e) => set({ place: e.target.value })} className={cx(input, "block w-full")} /></Field>
                <Field label="Date"><input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} className={cx(input, "block w-full")} /></Field>
                <Field label="Core message" hint="One sentence, under 15 words. Everything else supports it." className="md:col-span-2"><input value={f.message} maxLength={300} onChange={(e) => set({ message: e.target.value })} className={cx(input, "block w-full")} /></Field>
                <Field label="What the speaker will not talk about" className="md:col-span-2"><input value={f.avoid} maxLength={600} onChange={(e) => set({ avoid: e.target.value })} className={cx(input, "block w-full")} /></Field>
                <fieldset className="md:col-span-2">
                  <legend className="text-sm font-semibold">Language</legend>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {(Object.keys(langNames) as ScriptLang[]).map((l) => (
                      <label key={l} className={cx("cursor-pointer rounded-md border px-4 py-2 text-sm font-medium focus-within:ring-2 focus-within:ring-teal-600/40", f.lang === l ? "border-teal-800 bg-teal-800 text-white" : "border-line hover:bg-teal-50")}>
                        <input type="radio" name="lang" checked={f.lang === l} onChange={() => set({ lang: l })} className="sr-only" />{langNames[l]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </Card>
              {f.sections.map((s, i) => (
                <Section key={s.id} s={s} i={i} count={f.sections.length} lang={f.lang} active={s.id === target.id} locked={locked}
                  states={s.uses.map((u) => linkState(u, library, notReady))}
                  now={(u) => { const r = library.find((x) => x.id === u.researchId); const x = r?.findings.find((y) => y.id === u.findingId); return r && x ? findingUse(r, x) : null; }}
                  onChange={(fn) => setSection(s.id, fn)} onFocus={() => setActive(s.id)} onCaret={(lang, at) => { caret.current = { id: s.id, lang, at }; }}
                  onMove={(by) => move(i, by)}
                  onRemove={() => { if ((!s.text.te && !s.text.en) || window.confirm("Remove this part and its text?")) set({ sections: f.sections.filter((x) => x.id !== s.id) }); }} />
              ))}
              {!locked && f.sections.length < 40 && <button type="button" onClick={() => { const s = { id: crypto.randomUUID(), heading: none, hint: "", minutes: 1, text: none, uses: [] }; set({ sections: [...f.sections, s] }); setActive(s.id); }} className={cx(btn, secondary)}><Plus className="size-4" /> Add a part</button>}
              <Card title="Questions they may ask" bodyClassName="space-y-3">
                <p className="text-[13px] text-muted">For the speaker to prepare. They print after the script, not inside it.</p>
                <Questions value={f.questions} onChange={(questions) => set({ questions })} locked={locked} />
              </Card>
              <Card title="Notes for the team"><textarea value={f.notes} rows={3} maxLength={6000} onChange={(e) => set({ notes: e.target.value })} aria-label="Notes for the team" placeholder="Never printed" className={cx(input, "block w-full")} /></Card>
            </fieldset>
            {!locked && (
              <details className="rounded-lg border border-line bg-white px-5 py-3.5 text-sm">
                <summary className="cursor-pointer font-semibold">Before it is approved</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{approvalChecks.map((x) => <li key={x}>{x}</li>)}</ul>
              </details>
            )}
            {!locked ? (
              <SaveBar error={error} note={<>{dirty ? "Not saved yet" : script && `Saved ${fmtDate(script.updatedAt)}`} · about {fmtMinutes(total)} to speak{planned > 0 && `, ${fmtMinutes(planned)} planned`}</>}>
                {status === "approved" ? (
                  <>
                    <button value="approved" disabled={busy} className={cx(btn, primary)}>{busy ? "Saving…" : "Save changes"}</button>
                    <button value="draft" disabled={busy} className={cx(btn, secondary)}>Send back to the writer</button>
                  </>
                ) : (
                  <>
                    <button value="draft" disabled={busy} className={cx(btn, secondary)}>{busy ? "Saving…" : status === "ready" && canApprove ? "Send back to the writer" : "Save draft"}</button>
                    {canApprove ? <button value="approved" disabled={busy} className={cx(btn, primary)}>Approve</button> : <button value="ready" disabled={busy} className={cx(btn, primary)}>{status === "ready" ? "Save, still waiting for approval" : "Send for approval"}</button>}
                  </>
                )}
              </SaveBar>
            ) : error && <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">{error}</p>}
          </form>
          {script && !locked && <button type="button" onClick={() => void remove()} className={cx(btn, "mt-5 border border-red-200 bg-red-50 text-red-700 hover:bg-red-100")}>Delete this script</button>}
        </div>
        <div className="space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
          <Download f={f} refNo={script?.refNo ?? ""} approved={status === "approved" && !dirty} letterhead={letterhead} />
          <ScriptResearch library={library} asked={asked} scriptId={script?.id} first={research} target={target.heading.en || target.heading.te || "the new part"} locked={locked} onAdd={addFinding} onQuestions={addQuestions} />
        </div>
      </div>
    </div>
  );
}

const stateWords = { changed: "The research now says something else", recheck: "The research is being checked again", gone: "This finding was taken out of the research" } as const;

function Section({ s, i, count, lang, active, locked, states, now, onChange, onFocus, onCaret, onMove, onRemove }: {
  s: ScriptSection; i: number; count: number; lang: ScriptLang; active: boolean; locked: boolean; states: ReturnType<typeof linkState>[];
  now: (u: UsedFinding) => UsedFinding | null; onChange: (fn: (s: ScriptSection) => ScriptSection) => void; onFocus: () => void; onCaret: (l: TextLang, at: number) => void; onMove: (by: number) => void; onRemove: () => void;
}) {
  const langs = langsOf({ lang });
  const name = s.heading.en || s.heading.te || `Part ${i + 1}`;
  const warnings = locked ? [] : sectionWarnings(s, lang);
  return (
    <section aria-label={name} onFocus={onFocus} className={cx("rounded-lg border bg-white p-5", active && !locked ? "border-teal-600" : "border-line")}>
      <div className="flex items-start gap-2">
        <div className={cx("grid min-w-0 flex-1 gap-2", langs.length > 1 && "md:grid-cols-2")}>
          {langs.map((l) => <input key={l} value={s.heading[l]} maxLength={160} lang={l} onChange={(e) => onChange((x) => ({ ...x, heading: { ...x.heading, [l]: e.target.value } }))} aria-label={`Heading of part ${i + 1} (${langNames[l]})`} placeholder={`Heading in ${langNames[l]}`} className={cx(input, "block w-full font-display text-base font-semibold")} />)}
        </div>
        {!locked && (
          <div className="flex shrink-0">
            <button type="button" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => onMove(-1)} className={iconBtn}><ArrowUp className="size-4" /></button>
            <button type="button" aria-label={`Move ${name} down`} disabled={i === count - 1} onClick={() => onMove(1)} className={iconBtn}><ArrowDown className="size-4" /></button>
            <button type="button" aria-label={`Remove ${name}`} disabled={count === 1} onClick={onRemove} className={iconBtn}><X className="size-4" /></button>
          </div>
        )}
      </div>
      {s.hint && !locked && <p className="mt-2 text-[13px] text-muted">{s.hint}</p>}
      <div className={cx("mt-3 grid grid-cols-1 gap-3", langs.length > 1 && "md:grid-cols-2")}>
        {langs.map((l) => (
          <textarea key={l} value={s.text[l]} rows={6} maxLength={20000} lang={l} aria-label={`${name}, words to speak (${langNames[l]})`} placeholder={`Words to speak, in ${langNames[l]}`}
            onChange={(e) => onChange((x) => ({ ...x, text: { ...x.text, [l]: e.target.value } }))} onSelect={(e) => onCaret(l, e.currentTarget.selectionStart)}
            className={cx(input, "block min-h-32 w-full min-w-0 text-base! leading-relaxed [field-sizing:content]")} />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
        About {fmtMinutes(sectionMinutes(s, lang))} of
        <input type="number" min={0} max={180} step="any" value={s.minutes} onChange={(e) => onChange((x) => ({ ...x, minutes: Math.min(180, Math.max(0, Number(e.target.value) || 0)) }))} aria-label={`Minutes planned for ${name}`} className="w-16 rounded border border-line px-2 py-1 text-ink" /> min planned
      </p>
      {s.uses.length > 0 && (
        <ul aria-label={`Proof for ${name}`} className="mt-3 space-y-2 border-t border-line pt-3">
          {s.uses.map((u, j) => {
            const state = states[j];
            const fresh = state === "changed" ? now(u) : null;
            return (
              <li key={`${u.researchId}:${u.findingId}`} className="flex items-start gap-2 text-[13px]">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/research/${u.researchId}`} target="_blank" className="font-semibold text-teal-800 hover:underline">{u.refNo}</Link> <span className="text-muted">{[u.source, u.asOf].filter(Boolean).join(" · ")}</span>
                  {state !== "ok" && <p className="mt-1 flex items-start gap-1.5 font-semibold text-red-700"><TriangleAlert className="mt-0.5 size-4 shrink-0" /> {stateWords[state]}.</p>}
                  {fresh && (
                    <div className="mt-1 rounded-md bg-gold-50 p-3">
                      {[fresh.text.te, fresh.text.en].filter(Boolean).map((x, k) => <p key={k} className="mb-1">{x}</p>)}
                      <p className="mb-2 text-muted">{[fresh.source, fresh.asOf].filter(Boolean).join(" · ")}</p>
                      {!locked && <button type="button" onClick={() => onChange((x) => ({ ...x, uses: x.uses.map((y, k) => (k === j ? fresh : y)) }))} className="font-semibold text-teal-700 hover:underline">I corrected the script to match</button>}
                    </div>
                  )}
                </div>
                {!locked && <button type="button" aria-label={`Take ${u.refNo} off this part`} title="Take this proof off. The words stay." onClick={() => onChange((x) => ({ ...x, uses: x.uses.filter((_, k) => k !== j) }))} className="rounded-md p-1 text-muted hover:text-red-700"><X className="size-4" /></button>}
              </li>
            );
          })}
        </ul>
      )}
      {warnings.map((w) => <p key={w} className="mt-2 text-[13px] font-medium text-gold-600">{w}.</p>)}
    </section>
  );
}

function Download({ f, refNo, approved, letterhead }: { f: ScriptFields; refNo: string; approved: boolean; letterhead: Props["letterhead"] }) {
  const [extras, setExtras] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const get = async (lang: TextLang) => {
    setBusy(lang);
    setError("");
    try {
      await downloadScript(f, refNo || "New", letterhead, lang, "pdf", { approved, extras });
    } catch {
      setError("The PDF could not be made. Try again.");
    } finally {
      setBusy("");
    }
  };
  return (
    <Card title="Download for the speaker" bodyClassName="space-y-3">
      <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={extras} onChange={(e) => setExtras(e.target.checked)} className="accent-teal-800" /> With questions and proofs at the end</label>
      <div className="flex flex-wrap gap-2">
        {langsOf(f).map((l) => <button key={l} type="button" disabled={!!busy} onClick={() => void get(l)} className={cx(btn, secondary)}><FileDown className="size-4" /> {busy === l ? "Preparing…" : `${langNames[l]} PDF`}</button>)}
      </div>
      {!approved && <p className="text-[13px] text-muted">It says DRAFT until the script is approved and saved.</p>}
      {error && <p role="alert" className="text-[13px] font-semibold text-red-700">{error}</p>}
    </Card>
  );
}
