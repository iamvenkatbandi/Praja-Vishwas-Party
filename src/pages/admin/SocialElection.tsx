import { useState, type ReactNode } from "react";
import { ExternalLink, Plus } from "lucide-react";
import { endSocialElection, saveSocialElection } from "@/actions";
import { electionRules } from "@/content/social-election";
import { useView } from "@/lib/api";
import { dayIST } from "@/lib/legal";
import { states } from "@/lib/places";
import { stateOfKey, type StateKey } from "@/lib/social";
import { holdStarts, hourAndDay, votingEnds, type ElectionStage } from "@/lib/social-local";
import type { ViewData } from "@server/views";
import { Field } from "./deskParts";
import { ActForm, Pill } from "./legalParts";
import { MoreHead, StepNotOn } from "./socialParts";
import { Card, btn, cx, fmtDate, input, primary, secondary } from "./ui";

type Data = ViewData<"admin.socialelection">;
type Election = Data["list"][number];
const wide = cx(input, "w-full");
const stage: Record<ElectionStage, { label: string; tone: "gold" | "red" | "grey" }> = { before: { label: "Election time", tone: "gold" }, hold: { label: "Posting is stopped", tone: "red" }, over: { label: "Voting has ended", tone: "grey" } };

const areaName = (a: string, places: Data["places"]) => {
  const [state, district, constituency] = a.split("/");
  return constituency ? places.find((x) => x.id === a)?.constituency ?? constituency.replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : district ? `${district} district` : states[state as StateKey].en;
};
const areaList = (e: Election, places: Data["places"]) => {
  const names = e.areas.map((a) => areaName(a, places));
  return names.length > 6 ? `${names.slice(0, 5).join(", ")} and ${names.length - 5} more` : names.join(", ");
};

/** The switch for election time: from when nobody posts, and what the teams must do. */
export function SocialElections() {
  const d = useView("admin.socialelection");
  const [open, setOpen] = useState("");
  return (
    <div className="pb-8">
      <MoreHead title="Election time" sub="Switch it on when an election is announced. Posting then stops by itself for the last 48 hours before voting ends." actions={d.on && d.may && !open && <button type="button" onClick={() => setOpen("new")} className={cx(btn, primary)}><Plus className="size-4" /> Switch on for an election</button>} />
      {!d.on ? <StepNotOn file="011_pvp_social_local.sql" /> : (
        <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0 space-y-6">
            {open === "new" && <Card title="Switch on election time"><ElectionForm d={d} onDone={() => setOpen("")} /></Card>}
            {d.list.map((e) => (
              <Card key={e.id} title={e.name} actions={<Pill tone={stage[e.stage].tone}>{stage[e.stage].label}</Pill>}>
                {open === e.id ? <ElectionForm d={d} e={e} onDone={() => setOpen("")} /> : (
                  <div className="space-y-4 text-sm">
                    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                      <Row label="Where people vote">{areaList(e, d.places)}</Row>
                      <Row label="Voting ends">{hourAndDay(votingEnds(e))}</Row>
                      <Row label="Posting stops">{hourAndDay(holdStarts(e))}</Row>
                      <Row label="State and main accounts">{e.wide ? "They stop too" : "They go on"}</Row>
                    </dl>
                    {e.lawyer ? <p className="text-muted">Rules confirmed by {e.lawyer}, {fmtDate(e.lawyerAt)}.</p> : e.stage !== "over" && <p className="rounded-md bg-gold-50 px-4 py-3"><b>No lawyer has confirmed the rules yet.</b> Ask one before you depend on them, then write the name here.</p>}
                    {e.may && e.stage !== "over" && (
                      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-4">
                        <button type="button" onClick={() => setOpen(e.id)} className={cx(btn, secondary)}>Change</button>
                        <ActForm run={endSocialElection} hidden={{ id: e.id }} ask={`Switch election time off for ${e.name}? Every place there can post again at once.`} tone="link" button="Switch it off" />
                      </div>
                    )}
                  </div>
                )}
              </Card>
            ))}
            {!d.list.length && open !== "new" && <Card><p className="text-sm text-muted">Election time is off. All places can post.</p></Card>}
            <Card title="What changes when it is on">
              <ul className="list-disc space-y-2 pl-5 text-sm">
                <li>For the last 48 hours before voting ends, the places there cannot open the words, add their line or save a link. This includes the phone pages of mandals and villages.</li>
                <li>Every new post must say whether it is a paid advertisement. A paid one needs the number of its certificate before it can be approved.</li>
                <li>A post planned for the stopped hours shows a warning.</li>
                <li>The page cannot stop somebody inside Instagram or X. Call the places too, and tell them not to post on their own accounts either.</li>
              </ul>
            </Card>
          </div>
          <Card title="Rules to follow">
            <ul className="space-y-5 text-sm">
              {electionRules.map((r) => <li key={r.title}><p className="font-semibold">{r.title}</p><p className="mt-0.5">{r.text}</p><a href={r.href} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] text-teal-700 underline">{r.source} <ExternalLink className="size-3" /></a></li>)}
            </ul>
            <p className="mt-5 rounded-md bg-gold-50 px-3 py-2 text-[13px]">Read in December 2026. A lawyer must confirm these rules before each election. Local body elections are run by the State Election Commission, whose rules can differ.</p>
          </Card>
        </div>
      )}
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <div><dt className="text-[13px] text-muted">{label}</dt><dd className="font-semibold">{children}</dd></div>;

type Level = "state" | "district" | "constituency";
function ElectionForm({ d, e, onDone }: { d: Data; e?: Election; onDone: () => void }) {
  const { me: u } = useView("admin.panel");
  const first = e?.areas[0];
  const [state, setState] = useState<StateKey>((first ? stateOfKey(first) : u.scopeState ?? "AP") as StateKey);
  const [level, setLevel] = useState<Level>(!first ? "state" : (["state", "district", "constituency"] as const)[first.split("/").length - 1]);
  const [picked, setPicked] = useState<string[]>(e?.areas ?? []);
  const options = level === "district" ? states[state].districts.map((x) => ({ id: `${state}/${x}`, name: x })) : level === "constituency" ? d.places.filter((x) => x.state === state).map((x) => ({ id: x.id, name: x.constituency })) : [];
  const areas = level === "state" ? [state] : options.filter((o) => picked.includes(o.id)).map((o) => o.id);
  const send = (fd: FormData) => {
    fd.delete("areas");
    for (const a of areas) fd.append("areas", a);
    return saveSocialElection(fd);
  };
  return (
    <ActForm run={send} hidden={e ? { id: e.id } : {}} button={e ? "Save" : "Switch it on"} keep onDone={onDone} extra={<button type="button" onClick={onDone} className={cx(btn, secondary)}>Cancel</button>} className="space-y-5">
      <Field label="Which election?"><input name="name" required minLength={3} maxLength={100} defaultValue={e?.name} placeholder="For example: Tenali by-election" className={wide} /></Field>
      <div className="space-y-3">
        <p className="text-sm font-semibold">Where do people vote?</p>
        <div className="flex flex-wrap gap-3">
          <select aria-label="State" value={state} disabled={!!u.scopeState} onChange={(x) => setState(x.target.value as StateKey)} className={input}>{(["AP", "TG"] as const).map((k) => <option key={k} value={k}>{states[k].en}</option>)}</select>
          <select aria-label="Area" value={level} onChange={(x) => setLevel(x.target.value as Level)} className={input}><option value="state">The whole state</option><option value="district">Some districts</option><option value="constituency">Some constituencies</option></select>
        </div>
        {level !== "state" && (options.length ? (
          <div className="grid max-h-60 gap-x-4 overflow-y-auto rounded-md border border-line p-3 sm:grid-cols-2" role="group" aria-label="Areas">
            {options.map((o) => <label key={o.id} className="flex gap-3 py-1.5 text-sm"><input type="checkbox" checked={picked.includes(o.id)} onChange={(x) => setPicked(x.target.checked ? [...picked, o.id] : picked.filter((p) => p !== o.id))} className="size-5 shrink-0 accent-teal-700" />{o.name}</label>)}
          </div>
        ) : <p className="text-sm text-muted">No constituency of this state is in the list yet. Add it under Accounts, or choose its district.</p>)}
      </div>
      <div className="flex flex-wrap gap-4">
        <Field label="Voting day"><input name="day" type="date" required min={dayIST()} defaultValue={e?.day} className={input} /></Field>
        <Field label="Voting ends at"><input name="end" type="time" required defaultValue={e?.end ?? "18:00"} className={input} /></Field>
      </div>
      <p className="text-[13px] text-muted">Take both from the notice of the Election Commission. When places vote on different days, switch it on once for each day.</p>
      <label className="flex gap-3 text-sm"><input type="checkbox" name="wide" defaultChecked={e?.wide ?? true} className="size-5 shrink-0 accent-teal-700" /><span>The state&rsquo;s accounts and the main party&rsquo;s accounts stop too, because voters there read them.</span></label>
      <Field label="Lawyer who confirmed the rules" hint="Leave it empty until a lawyer has read the rules on this page."><input name="lawyer" maxLength={80} defaultValue={e?.lawyer} autoComplete="off" className={wide} /></Field>
    </ActForm>
  );
}
