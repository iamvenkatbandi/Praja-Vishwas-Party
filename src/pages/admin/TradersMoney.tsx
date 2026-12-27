import { useState } from "react";
import { deleteMoneyComplaint, noteMoneyComplaint } from "@/actions";
import { useView } from "@/lib/api";
import { fmtDay } from "./deskWords";
import { Field } from "./deskParts";
import { ActForm, CallLink, Pill } from "./legalParts";
import { Cancel, box, check, placeOf, textLink, wide } from "./wingParts";
import { TradersHead, TradersNotOn } from "./tradersParts";
import { Card, btn, cx, fmtDate, secondary } from "./ui";
import type { ViewData } from "@server/views";

/* Complaints that somebody took money in the party's name. The server gives this page only to the Founder. */

type Complaint = ViewData<"admin.tradersmoney">["list"][number];

function Item({ m }: { m: Complaint }) {
  const [write, setWrite] = useState(false);
  const open = m.status === "open";
  return (
    <li className="space-y-3 py-5 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-52 flex-1 font-semibold">{m.no} <span className="font-normal text-muted">· {placeOf(m)}{m.day && ` · ${fmtDay(m.day)}`}</span></p>
        <Pill tone={open ? "red" : "grey"}>{open ? "Open" : "Closed"}</Pill>
      </div>
      <p className="whitespace-pre-line">{m.what}</p>
      <dl className="grid gap-4 sm:grid-cols-3">
        <div><dt className="text-muted">Who asked for money, as the caller says</dt><dd className="font-semibold">{m.about || "Not known"}</dd></div>
        <div><dt className="text-muted">Caller</dt><dd className="font-semibold">{m.name || (m.mobile ? "No name given" : "Does not want to give a name")}{m.mobile && <> · <CallLink mobile={m.mobile}>{m.mobile}</CallLink></>}</dd></div>
        <div><dt className="text-muted">Written down by</dt><dd className="font-semibold">{m.createdBy}, {fmtDate(m.createdAt)}</dd></div>
      </dl>
      {m.notes.length > 0 && <ul className="space-y-1.5">{m.notes.map((n, i) => <li key={i} className="border-l-2 border-teal-100 pl-3"><span className="text-muted">{fmtDate(n.at)}:</span> {n.text}</li>)}</ul>}
      {write ? (
        <ActForm run={noteMoneyComplaint} hidden={{ id: m.id }} button="Save" keep onDone={() => setWrite(false)} className="space-y-3 rounded-lg border border-line p-4" extra={<Cancel go={() => setWrite(false)} />}>
          <Field label="What was done"><textarea name="text" required rows={2} maxLength={1000} className={wide} /></Field>
          <label className={check}><input type="checkbox" name="close" defaultChecked={!open} className={box} />This complaint is closed.</label>
        </ActForm>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setWrite(true)} className={open ? cx(btn, secondary) : textLink}>{open ? "Write what was done" : "Write more"}</button>
          <ActForm run={deleteMoneyComplaint} hidden={{ id: m.id }} button="Delete" tone="link" ask={`Delete ${m.no} for good?`} className="flex items-center" />
        </div>
      )}
    </li>
  );
}

export function TradersMoney() {
  const d = useView("admin.tradersmoney");
  return (
    <div className="pb-8">
      <TradersHead title="Money taken in the party's name" eyebrow="Only for you" sub="Only the Founder can open this page. The wing does not see these complaints or how many there are, not even the person who wrote one down." />
      {!d.on ? <TradersNotOn /> : (
        <div className="space-y-6">
          <Card title="What to do">
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              <li>Never tell the local leader who complained.</li>
              <li>Call the shop yourself, or send one person from outside the district.</li>
              <li>Pause the post while you check, then decide with the Ethics Committee.</li>
              <li>Asking for money with a threat is a crime. The shop can go to the police at any time, and nobody may ask them not to.</li>
            </ul>
          </Card>
          <Card title={`Complaints (${d.list.length})`}>
            {d.list.length ? <ul className="-my-5 divide-y divide-line">{d.list.map((m) => <Item key={m.id} m={m} />)}</ul> : <p className="text-sm text-muted">None. Anybody in the wing writes one down under New help call.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
