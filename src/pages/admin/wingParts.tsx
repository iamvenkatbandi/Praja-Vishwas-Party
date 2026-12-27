import { useEffect, useState, type ReactNode } from "react";
import { FileText, Lock, Plus } from "lucide-react";
import Link from "@/components/Link";
import type { FarmResult } from "@/actions";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { loadMandals, type Mandal } from "@/lib/mandals";
import { usePathname } from "@/lib/nav";
import { states } from "@/lib/places";
import { agreeLine, answerKinds, wingOpen, type WingCase, type WingFile, type WingPlace } from "@/lib/wing-work";
import { Field } from "./deskParts";
import { fmtDay } from "./deskWords";
import { ActForm, CallLink, DayPill } from "./legalParts";
import { Card, btn, cx, fmtDate, input, primary, secondary } from "./ui";

/* Pieces shared by the working pages of the community wings: the tabs, the place, and the cards of one problem. */

export const wide = cx(input, "w-full");
export const NEVER = "Never ask or write the caste, the vote, the Aadhaar number or the bank account number.";
export const check = "flex items-start gap-2 text-sm";
export const box = "mt-0.5 size-4 shrink-0 accent-teal-700";
export const textLink = "text-[13px] font-semibold text-teal-700 underline";
export const listLink = "-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 hover:bg-teal-50/40";

/** The buttons and choices of every small form. */
export const Cancel = ({ go }: { go: () => void }) => <button type="button" onClick={go} className={cx(btn, secondary)}>Cancel</button>;
export const Add = ({ go, children }: { go: () => void; children: string }) => <button type="button" onClick={go} className={cx(btn, primary)}><Plus className="size-4" /> {children}</button>;
export const Options = ({ list }: { list: Record<string, string> }) => <><option value="" disabled>Choose</option>{Object.entries(list).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>;
/** The line that is read to the person, and the two ticks without which no name is kept. */
export const AgreeBox = ({ adult }: { adult: string }) => (
  <div className="space-y-3 rounded-lg border border-gold-500 bg-gold-50 p-4">
    <p className="text-sm font-semibold">Read this aloud before you write the name</p>
    <p lang="te" className="text-[15px]">{agreeLine.te}</p>
    <p className="text-sm text-muted">{agreeLine.en}</p>
    <label className={check}><input type="checkbox" name="agreed" required className={box} />The person agreed.</label>
    <label className={check}><input type="checkbox" name="adult" required className={box} />{adult}</label>
  </div>
);

export function WingTabs({ label, home, tabs: all }: { label: string; home: string; tabs: { href: string; label: string; show: boolean }[] }) {
  const path = usePathname();
  const tabs = all.filter((t) => t.show);
  if (tabs.length < 2) return null;
  return (
    <nav aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b border-line print:hidden">
      {tabs.map((t) => {
        const on = t.href === home ? path === home : path.startsWith(t.href);
        return <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm", on ? "border-teal-700 font-semibold text-teal-900" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>;
      })}
    </nav>
  );
}

export const WingNotOn = () => (
  <Card title="Not switched on yet"><p className="text-sm">These records need their own private tables. Run <code>supabase/migrations/012_pvp_wings.sql</code> once in the Supabase SQL editor, then open this page again. The team map works already.</p></Card>
);

export const placeOf = (p: { state?: string; district: string; constituency?: string; mandal?: string; village?: string }) => [p.village, p.mandal && `${p.mandal} mandal`, p.district].filter(Boolean).join(", ");

type Names = { district: string; name: string }[];
/** State, district, constituency, mandal and village. A login with only one area does not have to choose it. */
export function PlaceFields({ p, constituencies, village, mandal: ask = "needed" }: { p?: Partial<WingPlace>; constituencies: Names; village?: "needed" | "none"; mandal?: "needed" | "known" | "none" }) {
  const { me: u } = useView("admin.panel");
  const [state, setState] = useState<string>(u.scopeState ?? p?.state ?? "");
  const [district, setDistrict] = useState<string>(u.scopeDistrict ?? p?.district ?? "");
  const [mandal, setMandal] = useState(p?.mandal ?? "");
  const [map, setMap] = useState<{ district: string; mandals: Mandal[] }>();
  // Only suggestions: a name that is not on the map can be typed.
  useEffect(() => {
    let stop = false;
    if (district) loadMandals(district).then((mandals) => !stop && setMap({ district, mandals }), () => undefined);
    return () => { stop = true; };
  }, [district]);
  const mandals = map?.district === district ? map.mandals : [];
  const villages = [...new Set(mandals.find((m) => m.en.toLowerCase() === mandal.trim().toLowerCase())?.villages.flatMap((v) => (v.en ? [v.en] : [])) ?? [])];
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {!u.scopeState && (
        <Field label="State">
          <select name="state" required value={state} onChange={(e) => { setState(e.target.value); setDistrict(""); }} className={wide}>
            <option value="" disabled>Choose</option>
            {(["AP", "TG"] as const).map((k) => <option key={k} value={k}>{states[k].en}</option>)}
          </select>
        </Field>
      )}
      {!u.scopeDistrict && (
        <Field label="District">
          <select name="district" required disabled={!state} value={district} onChange={(e) => setDistrict(e.target.value)} className={wide}>
            <option value="" disabled>Choose</option>
            {state && states[state as "AP" | "TG"].districts.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
      )}
      {ask !== "none" && <Field label={ask === "needed" ? "Mandal" : "Mandal, if known"}><input name="mandal" required={ask === "needed"} maxLength={80} list="wing-mandals" value={mandal} onChange={(e) => setMandal(e.target.value)} autoComplete="off" className={wide} /></Field>}
      <datalist id="wing-mandals">{mandals.map((m) => <option key={m.en} value={m.en} />)}</datalist>
      {village !== "none" && <Field label={village === "needed" ? "Village" : "Village, if known"}><input name="village" required={village === "needed"} maxLength={80} list="wing-villages" defaultValue={p?.village} autoComplete="off" className={wide} /></Field>}
      <datalist id="wing-villages">{villages.map((v) => <option key={v} value={v} />)}</datalist>
      {!u.scopeConstituency && (
        <Field label="Constituency, if known"><input name="constituency" maxLength={60} list="wing-constituencies" defaultValue={p?.constituency} autoComplete="off" className={wide} /></Field>
      )}
      <datalist id="wing-constituencies">{constituencies.filter((c) => c.district === district).map((c) => <option key={c.name} value={c.name} />)}</datalist>
    </div>
  );
}

/* ---------- one problem ---------- */

export function Steps({ list, at }: { list: { label: string; note?: string }[]; at: number }) {
  return (
    <ol className={cx("mb-6 grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-3", list.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-6")}>
      {list.map((s, i) => <li key={s.label} aria-current={i === at ? "step" : undefined} className={cx("border-t-4 pt-1.5 text-[13px]", i < at ? "border-green-600 text-ink" : i === at ? "border-gold-500 font-semibold text-ink" : "border-line text-muted")}>{i + 1}. {s.label}{s.note && <span className="block font-normal text-muted">{s.note}</span>}</li>)}
    </ol>
  );
}

export const Line = ({ label, name, mobile, note }: { label: string; name?: string; mobile?: string; note?: string }) => (
  <div className="border-b border-line py-2.5 last:border-0">
    <p className="text-[13px] text-muted">{label}</p>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><p className="text-sm font-semibold">{name || "Nobody yet"}</p><CallLink mobile={mobile}>{mobile}</CallLink></div>
    {note && <p className="text-[13px] text-muted">{note}</p>}
  </div>
);

type Run = (fd: FormData) => Promise<FarmResult>;
/** What the cards need to know about one problem and the person who looks at it. */
interface Shown {
  c: Omit<WingCase, "files" | "holderId">;
  full: boolean;
  manage: boolean;
  files: WingFile[];
  fileCount: number;
  holder?: { id: string; name: string; mobile?: string; active: boolean };
  staff: { id: string; name: string; area: string }[];
}

export function DiaryCard({ d, run, placeholder }: { d: Shown; run: Run; placeholder: string }) {
  const { c } = d;
  return (
    <Card title="Diary">
      {wingOpen(c) && (
        <ActForm run={run} hidden={{ id: c.id }} button="Add to the diary" className="mb-5 space-y-3">
          <Field label="What was done" hint={NEVER}><textarea name="text" required rows={2} maxLength={1000} className={wide} /></Field>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <Field label="Next date"><input name="nextDate" type="date" min={dayIST()} className={wide} /></Field>
            <Field label="What happens that day"><input name="nextWhat" maxLength={160} placeholder={placeholder} className={wide} /></Field>
          </div>
        </ActForm>
      )}
      <ol className="space-y-3">{c.diary.map((n) => <li key={n.id} className="border-l-2 border-teal-100 pl-4"><p className="text-[13px] text-muted">{fmtDate(n.at)} · {n.by}</p><p className="whitespace-pre-line text-sm">{n.text}</p></li>)}</ol>
      <p className="mt-4 text-[13px] text-muted">Lines cannot be changed. To correct one, add a new line.</p>
    </Card>
  );
}

export function FilesCard({ d, path, add, remove, placeholder }: { d: Shown; path: string; /** Left out when no file may be added. */ add?: Run; remove: Run; placeholder: string }) {
  const { c, full, manage, files } = d;
  const open = wingOpen(c);
  return (
    <Card title={`Photos and papers (${d.fileCount})`}>
      {!full && <p className="text-sm text-muted">Only the people working on it can open the files.</p>}
      {files.length > 0 && (
        <ul className="mb-5 divide-y divide-line">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 py-3">
              <FileText className="size-5 shrink-0 text-teal-700" />
              <div className="min-w-48 flex-1">
                <a href={`${path}/${c.id}/${f.id}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-teal-800 underline">{f.title}</a>
                <p className="text-[13px] text-muted">Added by {f.by}, {fmtDate(f.at)}</p>
              </div>
              {manage && open && <ActForm run={remove} hidden={{ id: c.id, file: f.id }} button="Remove" tone="link" ask={`Remove "${f.title}" for good?`} className="flex items-center gap-2" />}
            </li>
          ))}
        </ul>
      )}
      {full && open && add ? (
        <ActForm run={add} hidden={{ id: c.id }} button="Add the file" tone="secondary">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="What it is"><input name="title" required maxLength={120} placeholder={placeholder} className={wide} /></Field>
            <Field label="Photo or PDF" hint="At most 4 MB. No Aadhaar card and no bank book"><input name="file" type="file" required accept="image/jpeg,image/png,application/pdf" className={wide} /></Field>
          </div>
        </ActForm>
      ) : full && files.length === 0 && <p className="text-sm text-muted">No files.</p>}
    </Card>
  );
}

export function NextDateCard({ c, today }: { c: Shown["c"]; today: string }) {
  if (!wingOpen(c)) return null;
  return (
    <Card title="Next date" actions={c.nextDate && <DayPill day={c.nextDate} today={today} />}>
      <p className="font-display text-lg font-semibold">{c.nextDate ? fmtDay(c.nextDate) : "Not set"}</p>
      {c.nextWhat && <p className="text-sm text-muted">{c.nextWhat}</p>}
      <p className="mt-2 text-[13px] text-muted">To change it, add a line to the diary.</p>
    </Card>
  );
}

/** Who has the problem, and who has the work. */
export function PeopleCard({ d, who, children }: { d: Shown; who: string; children?: ReactNode }) {
  const { c, holder } = d;
  return (
    <Card title="People">
      {c.erasedAt ? <p className="text-sm">The person&rsquo;s details were removed on {fmtDate(c.erasedAt)}.</p> : <Line label={who} name={c.name} mobile={c.mobile} note={`Agreed on ${fmtDate(c.agreedAt)} that we keep the name and number.`} />}
      {children}
      <Line label="Has the work" name={holder && `${holder.name}${holder.active ? "" : " (login suspended)"}`} mobile={holder?.mobile} />
      {c.localName && <Line label="Local leader who goes there" name={c.localName} mobile={c.localMobile} />}
    </Card>
  );
}

export function GiveCard({ d, run, today, hint }: { d: Shown; run: Run; today: string; hint: string }) {
  const { c } = d;
  if (!wingOpen(c) || c.answer) return null;
  return (
    <Card title={c.status === "new" ? "Give the work" : "Change who has the work"}>
      <ActForm key={`${d.holder?.id}-${c.localName}`} run={run} hidden={{ id: c.id }} button="Save" keep tone={c.status === "new" ? "primary" : "secondary"}>
        <Field label="Person with a login" hint={d.staff.length ? undefined : "Nobody of this area has a login yet. Write the local leader below."}><select name="holderId" defaultValue={d.holder?.id ?? ""} className={wide}><option value="">Nobody</option>{d.staff.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.area === "AP" || a.area === "TG" ? states[a.area].en : a.area})</option>)}</select></Field>
        <Field label="Local leader who goes there" hint={hint}><input name="localName" maxLength={100} defaultValue={c.localName} className={wide} /></Field>
        <Field label="Their mobile"><input name="localMobile" type="tel" maxLength={20} defaultValue={c.localMobile} className={wide} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Next date"><input name="nextDate" type="date" required min={today} defaultValue={c.nextDate && c.nextDate >= today ? c.nextDate : today} className={wide} /></Field>
          <Field label="What happens that day"><input name="nextWhat" maxLength={160} defaultValue={c.nextWhat} className={wide} /></Field>
        </div>
        <p className="text-[13px] text-muted">Phone them too: the control room cannot ring anyone or send an SMS.</p>
      </ActForm>
    </Card>
  );
}

/** Write the answer, tell the person, close; and open again. */
export function AnswerCards({ d, answer, close, reopen, said, isPrivate, told = "I told the person" }: { d: Shown; answer: Run; close: Run; reopen: Run; said: string; isPrivate: boolean; told?: string }) {
  const { c } = d;
  const hidden = { id: c.id };
  if (!wingOpen(c)) return <Card title="Closed"><p className="text-sm">Closed on {fmtDate(c.closedAt)}.</p>{d.manage && !c.erasedAt && <ActForm run={reopen} hidden={hidden} button="Open again" tone="secondary" className="mt-3" />}</Card>;
  if (!d.full) return null;
  return (
    <Card title={c.answer ? "Tell the person, then close" : "Write the answer"}>
      {c.answer && (
        <ActForm run={close} hidden={hidden} button="Close the record" className="mb-4 space-y-3 border-b border-line pb-4">
          <label className={check}><input type="checkbox" name="told" required className={box} />{told}: {answerKinds[c.answer.kind].toLowerCase()}.</label>
          {c.ticketNo && !isPrivate && <p className="rounded-md bg-gold-50 px-3 py-2 text-[13px]">When you close it, the person can read this answer on the website with ticket {c.ticketNo}.</p>}
        </ActForm>
      )}
      <ActForm key={c.answer?.at} run={answer} hidden={hidden} button={c.answer ? "Change the answer" : "Save the answer"} tone="secondary">
        <Field label="Result"><select name="kind" required defaultValue={c.answer?.kind ?? ""} className={wide}><option value="" disabled>Choose</option>{Object.entries(answerKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label={said} hint="Also when it is no. In plain words, as you would tell the person"><textarea name="text" required rows={3} maxLength={1000} defaultValue={c.answer?.text} className={wide} /></Field>
      </ActForm>
    </Card>
  );
}

export function ForgetCard({ d, run, what }: { d: Shown; run: Run; what: string }) {
  const { c } = d;
  if (!d.manage || c.erasedAt) return null;
  return (
    <Card title="If the person asks us to forget them">
      <p className="mb-3 text-[13px] text-muted">Removes the {what} for good, and closes the record. Only {c.caseNo} stays, for the count.{c.ticketNo && " The ticket in the Grievance desk is not removed."}</p>
      <ActForm run={run} hidden={{ id: c.id }} button="Remove their details" tone="danger" ask="Remove everything about this person for good? This cannot be undone." />
    </Card>
  );
}

/** The private records of the area that this person may not open: only that they exist. */
export const ClosedNote = ({ n, what, who }: { n: number; what: string; who: string }) =>
  n > 0 && <p className="mt-3 flex items-center gap-2 text-[13px] text-muted"><Lock className="size-3.5 shrink-0" /> {n} {what}{n === 1 ? "" : "s"} open. Only {who} can read {n === 1 ? "it" : "them"}.</p>;
