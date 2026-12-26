import { useSearchParams } from "react-router";
import { Printer } from "lucide-react";
import Link from "@/components/Link";
import { useView } from "@/lib/api";
import { states } from "@/lib/places";
import { shortNumber } from "@/lib/social-more";
import { platformNames } from "@/lib/social-map";
import { Leads } from "./SocialDesk";
import { fmtDay } from "./deskWords";
import { CopyButton, Marks, MoreHead, MoreNotOn, SOCIAL, deskNames } from "./socialParts";
import { Card, StatCard, btn, cx, secondary } from "./ui";

const th = "px-3 py-2 text-right font-medium first:text-left";
const td = "px-3 py-2 text-right tabular-nums first:text-left first:font-semibold";
const areaName = (n: string) => (n === "AP" || n === "TG" ? states[n].en : n);
const signed = (n?: number) => (n === undefined ? "no number last week" : n === 0 ? "no change" : `${n > 0 ? "+" : "−"}${shortNumber(Math.abs(n))}`);

/** The week in numbers. Everything is counted from the page, except followers and views, which people type. */
export function SocialReport() {
  const [params, setParams] = useSearchParams();
  const d = useView("admin.socialreport", { week: params.get("week") ?? undefined });
  const go = (week?: string) => setParams(week ? { week } : {});
  const week = `${fmtDay(d.from)} to ${fmtDay(d.to)}`;
  const area = d.teams.length > 1 ? "Whole wing" : d.teams[0] === "main" ? "Main party" : deskNames[d.teams[0]];
  const r = d.replies;
  const text = [
    `Social Media weekly report, ${area}`, week, "",
    `Posts sent out: ${d.posts}`,
    `Constituencies that posted: ${d.active} of ${d.places}`,
    `Links from the constituencies: ${d.links}`, "",
    "Followers", ...d.follow.map((f) => `${platformNames[f.platform]}: ${shortNumber(f.followers)} (${signed(f.change)}), views ${shortNumber(f.views)}`), "",
    ...(d.best.length ? ["Best posts", ...d.best.map((b, i) => `${i + 1}. ${b.title}${b.views !== undefined ? `, ${shortNumber(b.views)} views` : ""}`), ""] : []),
    `Questions and reports: ${r.came}. Answered: ${r.answered}, in time: ${r.inTime}. Sent to other desks: ${r.passed}.`,
    `Local news sent: ${d.news.sent}. Made into posts: ${d.news.used}.`,
    ...(d.help.length ? ["", `Need help: ${d.help.map((x) => x.constituency).join(", ")}`] : []),
  ].join("\n");
  return (
    <div className="pb-8">
      <MoreHead title="Weekly report" sub={`${area} · ${week}${d.current ? " (this week so far)" : ""}`} actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => go(d.previous)} className={cx(btn, secondary)}>Week before</button>
          {d.next && <button type="button" onClick={() => go(d.next)} className={cx(btn, secondary)}>Week after</button>}
          {d.on && <><CopyButton text={text} /><button type="button" onClick={() => window.print()} className={cx(btn, secondary)}><Printer className="size-4" /> Print</button></>}
        </div>
      } />
      {!d.on ? <MoreNotOn /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <StatCard label="Posts sent out" value={d.posts} />
            <StatCard label="Constituencies that posted" value={`${d.active} of ${d.places}`} />
            <StatCard label="Answers within a day" value={r.answered ? `${r.inTime} of ${r.answered}` : "None yet"} hint={r.waiting ? `${r.waiting} waiting now` : undefined} />
            <StatCard label="Local news used" value={`${d.news.used} of ${d.news.sent}`} />
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <Card title="Followers and views">
              {d.follow.length ? (
                <div className="overflow-x-auto"><table className="w-full text-sm">
                  <thead className="border-b border-line text-[13px] text-muted"><tr><th className={th}>App</th><th className={th}>Followers</th><th className={th}>Change</th><th className={th}>Views</th></tr></thead>
                  <tbody className="divide-y divide-line">{d.follow.map((f) => <tr key={f.platform}><td className={td}><span className="flex items-center gap-2"><Marks list={[f.platform]} />{platformNames[f.platform]}</span></td><td className={td}>{shortNumber(f.followers)}</td><td className={cx(td, f.change === undefined ? "text-[13px] text-muted" : f.change < 0 && "text-red-800")}>{signed(f.change)}</td><td className={td}>{shortNumber(f.views)}</td></tr>)}</tbody>
                </table></div>
              ) : <p className="text-sm text-muted">No numbers were written for this week.</p>}
              {d.unwritten > 0 && <p className="mt-3 text-[13px] text-muted">{d.unwritten} of {d.accounts} places have not written their numbers. They are typed under <Link href={`${SOCIAL}/accounts`} className="font-semibold text-teal-700 underline">Accounts</Link>. The change counts only accounts written in both weeks.</p>}
            </Card>
            <Card title="Best posts">
              {d.best.length ? <ol className="divide-y divide-line">{d.best.map((b) => <li key={b.id} className="py-3 text-sm first:pt-0 last:pb-0"><Link href={`${SOCIAL}/posts/${b.id}`} className="font-semibold text-teal-800 hover:underline">{b.title}</Link><span className="block text-[13px] text-muted">{[b.postNo, b.views !== undefined ? `${shortNumber(b.views)} views` : "views not written", `${b.places} place${b.places === 1 ? "" : "s"} posted it`].join(" · ")}</span>{b.result && <span className="mt-1 block">{b.result}</span>}</li>)}</ol> : <p className="text-sm text-muted">No posts in this week.</p>}
            </Card>
          </div>
          <Card title={`Places that need help (${d.help.length})`}>
            {d.help.length ? <ul className="grid gap-x-8 sm:grid-cols-2">{d.help.map((x) => <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3 text-sm"><span className="min-w-36 flex-1"><b>{x.constituency}</b><span className="block text-[13px] text-muted">{x.district} · {x.open ? "nothing posted this week" : "no account is open"}</span></span><span className="print:hidden"><Leads x={x} /></span></li>)}</ul> : <p className="text-sm text-muted">{d.places ? "Every constituency posted this week." : "No constituency has been added yet."}</p>}
          </Card>
          {d.groups.length > 1 && (
            <Card title={d.byState ? "By state" : "By district"}>
              <div className="overflow-x-auto"><table className="w-full text-sm">
                <thead className="border-b border-line text-[13px] text-muted"><tr><th className={th}>{d.byState ? "State" : "District"}</th><th className={th}>Constituencies</th><th className={th}>Posted</th><th className={th}>Links</th></tr></thead>
                <tbody className="divide-y divide-line">{d.groups.map((g) => <tr key={g.name}><td className={td}>{areaName(g.name)}</td><td className={td}>{g.places}</td><td className={td}>{g.active}</td><td className={td}>{g.links}</td></tr>)}</tbody>
              </table></div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
