import { useState } from "react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { factText, releaseKinds, verdictColors, type ReleaseKind } from "@/content/factcheck";
import { useView } from "@/lib/api";
import type { FactStatus } from "@/lib/types";
import { Badge, Card, PageHead, btn, cx, primary, secondary } from "./ui";

const t = factText.en;
const statuses: Record<FactStatus, { label: string; badge: string }> = {
  ready: { label: "Waiting for approval", badge: "pending" },
  draft: { label: "Draft", badge: "closed" },
  published: { label: "On the website", badge: "verified" },
};
const about: Record<ReleaseKind, string> = {
  result: "You checked a claim. Show the claim, the result and what is true.",
  counter: "False or misleading news is spreading. Answer it quickly, with the truth in large letters.",
  info: "Nothing to correct: up to four facts that people should know.",
};

export default function FactChecks() {
  const { facts } = useView("admin.facts");
  const [show, setShow] = useState<FactStatus | "">("");
  const list = facts.filter((f) => !show || f.status === show);
  return (
    <div className="pb-8">
      <AdminTitle title="Fact check desk" />
      <PageHead
        title="Fact check desk"
        sub="Check a claim, write the answer with its proof, get it approved, and download the picture and press release to share."
        actions={<a href="/te/fact-check" target="_blank" rel="noreferrer" className={cx(btn, secondary)}>View public page ↗</a>}
      />
      <div className="mb-5 grid gap-4 md:grid-cols-3">
        {releaseKinds.map((k) => (
          <Link key={k} href={`/admin/fact-checks/new?kind=${k}`} className="group flex flex-col rounded-lg border border-line bg-white p-5 hover:border-teal-600">
            <span className="font-display text-lg font-semibold">{k === "counter" ? "Answer to false news" : t.kinds[k]}</span>
            <span className="mt-1 flex-1 text-sm text-muted">{about[k]}</span>
            <span className={cx(btn, primary, "mt-4 self-start")}>Write one</span>
          </Link>
        ))}
      </div>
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
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((f) => (
              <li key={f.id}>
                <Link href={`/admin/fact-checks/${f.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                  <span className="w-24 text-sm text-muted">{f.refNo}<span className="block text-[12px]">{f.date}</span></span>
                  <span className="min-w-52 flex-1 font-semibold text-ink">
                    {f.title.en || f.title.te}
                    <span className="block text-[13px] font-normal text-muted">{t.kinds[f.kind]} · {f.createdBy}</span>
                  </span>
                  {f.kind !== "info" && <span className="rounded px-2.5 py-1 text-xs font-semibold text-white" style={{ background: verdictColors[f.verdict] }}>{t.verdicts[f.verdict]}</span>}
                  <Badge value={statuses[f.status].badge} label={statuses[f.status].label} />
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{facts.length ? "None with this status." : "Nothing written yet. Choose one of the three above to start."}</p>}
      </Card>
    </div>
  );
}
