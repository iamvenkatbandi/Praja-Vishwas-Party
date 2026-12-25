import { useState } from "react";
import { Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { areaKeys, researchAreas, type ResearchArea } from "@/content/scripts";
import { useView } from "@/lib/api";
import type { ResearchStatus } from "@/lib/types";
import AskResearch from "./AskResearch";
import { StatusFilter } from "./deskParts";
import { fmtDay, researchStatus } from "./deskWords";
import { Badge, Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

/** Research Team: what was asked for, what is being worked on, and what scripts may use. */
export default function ResearchDesk() {
  const { list, canWrite, canScript } = useView("admin.researchList");
  const [show, setShow] = useState<ResearchStatus | "">("");
  const [area, setArea] = useState<ResearchArea | "">("");
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState(false);
  const words = q.trim().toLowerCase();
  const found = list.filter((r) => (!show || r.status === show) && (!area || r.area === area) && `${r.refNo} ${r.title} ${r.place} ${r.createdBy}`.toLowerCase().includes(words));
  return (
    <div className="pb-8">
      <AdminTitle title="Research" />
      <PageHead
        title="Research"
        sub="Find the facts with their sources and get them approved. Script writers then use them in press meets, speeches and meetings."
        actions={
          <>
            <button type="button" aria-expanded={asking} onClick={() => setAsking(!asking)} className={cx(btn, secondary)}>Ask for research</button>
            {canScript && <Link href="/admin/scripts" className={cx(btn, secondary)}>Script writing</Link>}
            {canWrite && <Link href="/admin/research/new" className={cx(btn, primary)}><Plus className="size-4" /> New research</Link>}
          </>
        }
      />
      {asking && <Card title="Ask the Research Team" className="mb-5 max-w-xl"><AskResearch onDone={() => setAsking(false)} /></Card>}
      <Card title={`Research (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(researchStatus) as ResearchStatus[]).map((s) => ({ key: s, label: researchStatus[s].label, count: list.filter((r) => r.status === s).length }))} />}>
        {list.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search research" placeholder="Search by subject, place, number or researcher" className={cx(input, "w-full sm:w-96")} />
            <select value={area} onChange={(e) => setArea(e.target.value as ResearchArea | "")} aria-label="Issue" className={input}>
              <option value="">All issues</option>
              {areaKeys.map((k) => <option key={k} value={k}>{researchAreas[k]}</option>)}
            </select>
          </div>
        )}
        {found.length ? (
          <ul className="divide-y divide-line">
            {found.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/research/${r.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                  <span className="w-24 text-sm text-muted">{r.refNo}</span>
                  <span className="min-w-52 flex-1 font-semibold text-ink">
                    {r.title}
                    <span className="block text-[13px] font-normal text-muted">
                      {[r.status === "asked" ? `Asked by ${r.askedBy}` : researchAreas[r.area], r.place, r.status !== "asked" && r.createdBy, r.findings > 0 && `${r.findings} finding${r.findings > 1 ? "s" : ""}`, r.used > 0 && `used in ${r.used} script${r.used > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {r.due && r.status !== "ready" && <span className="text-[13px] text-muted">Needed by {fmtDay(r.due)}</span>}
                  <Badge value={researchStatus[r.status].badge} label={researchStatus[r.status].label} />
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{list.length ? "Nothing found. Try another word, issue or status." : canWrite ? "No research yet. Start with New research." : "No approved research yet. Ask the Research Team for what you need."}</p>}
      </Card>
    </div>
  );
}
