import { useState } from "react";
import { useNavigate } from "react-router";
import { askExpert, passToWing } from "@/actions";
import { proTypes } from "@/lib/professionals";
import { passWings, type PassWing } from "@/lib/wing-pass";
import { fmtDay } from "./deskWords";
import { Field } from "./deskParts";
import { dayIST } from "@/lib/legal";
import { ActForm } from "./legalParts";
import { Cancel, Options, box, check, textLink, wide } from "./wingParts";
import { Card, btn, cx, secondary } from "./ui";

/* Between the wings: passing a problem on, asking for an expert, and where a problem went. */

/** For a problem of another wing, or one that needs an expert. Not shown for closed records. */
export function OtherWingCard({ from, c, to, list }: { from: PassWing; c: { id: string; caseNo: string; title: string; answer?: unknown; status: string }; to: PassWing[]; /** The page to go back to: the record is not in this wing any more. */ list: string }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"" | "pass" | "ask">("");
  const [wing, setWing] = useState<PassWing | "">("");
  const close = () => { setMode(""); setWing(""); };
  if (c.status === "closed" || c.answer) return null;
  const expert = from !== "professionals" && to.includes("professionals");
  return (
    <Card title="Does it need another wing?">
      {mode === "" && (
        <div className="space-y-3">
          <p className="text-[13px] text-muted">{expert ? "Ask for an expert and keep the problem here, or pass the whole problem to the wing it belongs to." : "Pass the whole problem to the wing it belongs to. The person keeps the same number."}</p>
          <div className="flex flex-wrap gap-2">
            {expert && <button type="button" onClick={() => setMode("ask")} className={cx(btn, secondary)}>Ask for an expert</button>}
            <button type="button" onClick={() => setMode("pass")} className={cx(btn, secondary)}>Pass it on</button>
          </div>
        </div>
      )}
      {mode === "ask" && (
        <ActForm run={askExpert} hidden={{ from, id: c.id }} button="Ask the Professionals Wing" keep onDone={close} extra={<Cancel go={close} />}>
          <Field label="What is the question about?"><select name="type" required defaultValue="" className={wide}><Options list={proTypes} /></select></Field>
          <Field label="The question, in a few words" hint="Without names"><input name="title" required minLength={3} maxLength={120} defaultValue={c.title} className={wide} /></Field>
          <Field label="What the expert must know" hint="Without the person's name, number or village"><textarea name="summary" rows={3} maxLength={2000} className={wide} /></Field>
          <p className="text-[13px] text-muted">The problem stays here, and the answer comes into the diary. The person&rsquo;s name and number are not sent.</p>
        </ActForm>
      )}
      {mode === "pass" && (
        <ActForm run={passToWing} hidden={{ from, id: c.id }} button="Pass it on" keep ask={`Pass ${c.caseNo} to the ${wing ? passWings[wing].name : "other wing"}? You cannot open it here any more.`} onDone={() => navigate(list)} extra={<Cancel go={close} />}>
          <Field label="To which wing?"><select name="to" required value={wing} onChange={(e) => setWing(e.target.value as PassWing)} className={wide}><option value="" disabled>Choose</option>{to.map((w) => <option key={w} value={w}>{passWings[w].name}</option>)}</select></Field>
          {wing && <Field key={wing} label="What is it about?"><select name="type" required defaultValue="" className={wide}><Options list={passWings[wing].types} /></select></Field>}
          <label className={check}><input type="checkbox" name="told" required className={box} />I told the person. They agree that this wing gets their name, number and problem, and they keep the number {c.caseNo}.</label>
          <p className="text-[13px] text-muted">The diary and the files go along. Phone the other wing too: the control room cannot ring anyone.</p>
        </ActForm>
      )}
    </Card>
  );
}

/** So that a caller who gives the old number hears which wing has the problem now. */
export function PassedNote({ list, words = "" }: { list: { id: string; caseNo: string; to: PassWing; at: string }[]; /** What was typed in the search box. */ words?: string }) {
  const found = list.filter((x) => x.caseNo.toLowerCase().includes(words));
  if (!found.length) return null;
  return (
    <details className="mt-4 text-sm" open={(!!words && found.length <= 5) || undefined}>
      <summary className={cx("cursor-pointer", textLink)}>Passed to another wing ({found.length})</summary>
      <ul className="mt-2 divide-y divide-line">{found.map((x) => <li key={x.id} className="flex flex-wrap gap-x-4 py-2"><span className="w-20 text-muted">{x.caseNo}</span><span className="flex-1 font-semibold">{passWings[x.to].name}</span><span className="text-muted">{fmtDay(dayIST(x.at))}</span></li>)}</ul>
    </details>
  );
}
