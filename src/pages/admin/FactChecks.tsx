import { useState } from "react";
import { ArrowRight, CircleCheck, Info } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { factText, verdictColors } from "@/content/factcheck";
import { useView } from "@/lib/api";
import type { FactStatus } from "@/lib/types";
import SocialPassed from "./SocialPassed";
import { Badge, Card, PageHead, btn, cx, input, secondary } from "./ui";

const t = factText.en;
const statuses: Record<FactStatus, { label: string; badge: string }> = {
  ready: { label: "Waiting for approval", badge: "pending" },
  draft: { label: "Draft", badge: "closed" },
  published: { label: "On the website", badge: "verified" },
};
const starts = [
  { kind: "result", Icon: CircleCheck, about: "Someone made a claim. Show it with the result, what is true and the proofs." },
  { kind: "info", Icon: Info, about: "Nothing to correct: up to four facts that people should know." },
] as const;

const fmtDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function FactChecks() {
  const { facts } = useView("admin.facts");
  const [show, setShow] = useState<FactStatus | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const list = facts.filter((f) => (!show || f.status === show) && `${f.refNo} ${f.title.te} ${f.title.en} ${f.createdBy}`.toLowerCase().includes(words));
  return (
    <div className="pb-8">
      <AdminTitle title="Fact check desk" />
      <PageHead
        title="Fact check desk"
        sub="Check a claim, write the answer with its proof, get it approved, and download the picture and press release to share."
        actions={<a href="/te/fact-check" target="_blank" rel="noreferrer" className={cx(btn, secondary)}>View public page ↗</a>}
      />
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        {starts.map(({ kind, Icon, about }) => (
          <Link key={kind} href={`/admin/fact-checks/new?kind=${kind}`} className="group flex gap-4 rounded-lg border border-line bg-white p-5 transition-colors hover:border-teal-700">
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-teal-800 text-white"><Icon className="size-5" /></span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-display text-lg font-semibold">{t.kinds[kind]} <ArrowRight className="size-4 text-teal-700 transition-transform group-hover:translate-x-1" /></span>
              <span className="mt-1 block text-sm text-muted">{about}</span>
            </span>
          </Link>
        ))}
      </div>
      <SocialPassed to="facts" />
      <Card
        title={`Releases (${list.length})`}
        actions={
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
            {(["", "ready", "draft", "published"] as const).map((s) => (
              <button key={s} onClick={() => setShow(s)} aria-pressed={show === s} className={cx("min-h-8 rounded-md px-3 text-[13px] font-medium", show === s ? "bg-teal-800 text-white" : "text-muted hover:bg-teal-50")}>
                {s ? `${statuses[s].label} (${facts.filter((f) => f.status === s).length})` : "All"}
              </button>
            ))}
          </div>
        }
      >
        {facts.length > 0 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search releases" placeholder="Search by headline, number or writer" className={cx(input, "mb-2 block w-full sm:max-w-sm")} />}
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((f) => (
              <li key={f.id}>
                <Link href={`/admin/fact-checks/${f.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                  <span className="w-28 text-sm text-muted">{f.refNo}<span className="block text-[12px]">{fmtDay(f.date)}</span></span>
                  <span className="min-w-52 flex-1 font-semibold text-ink">
                    {f.title.en || f.title.te}
                    <span className="block text-[13px] font-normal text-muted">{f.kind === "info" ? t.kinds.info : t.kinds.result} · {f.createdBy}</span>
                  </span>
                  {f.kind !== "info" && <span className="rounded px-2.5 py-1 text-xs font-semibold text-white" style={{ background: verdictColors[f.verdict] }}>{t.verdicts[f.verdict]}</span>}
                  <Badge value={statuses[f.status].badge} label={statuses[f.status].label} />
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{facts.length ? "Nothing found. Try another word or status." : "Nothing written yet. Choose one of the three above to start."}</p>}
      </Card>
    </div>
  );
}
