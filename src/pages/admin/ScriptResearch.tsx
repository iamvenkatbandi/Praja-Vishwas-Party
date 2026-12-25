import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import Link from "@/components/Link";
import { areaKeys, findingKinds, researchAreas, type ResearchArea } from "@/content/scripts";
import type { useView } from "@/lib/api";
import type { Finding, LikelyQuestion } from "@/lib/types";
import AskResearch from "./AskResearch";
import { fmtDay, researchStatus } from "./deskWords";
import { Badge, Card, btn, cx, input, secondary } from "./ui";

type Data = ReturnType<typeof useView<"admin.script">>;
export type LibraryItem = Data["library"][number];

/** Approved research beside the script. "Add" puts a finding into the part being written, with its source. */
export default function ScriptResearch({ library, asked, scriptId, first, target, locked, onAdd, onQuestions }: {
  library: LibraryItem[]; asked: Data["asked"]; scriptId?: string; first: string; target: string; locked: boolean;
  onAdd: (r: LibraryItem, f: Finding) => void; onQuestions: (q: LikelyQuestion[]) => void;
}) {
  const [q, setQ] = useState("");
  const [area, setArea] = useState<ResearchArea | "">("");
  const [open, setOpen] = useState(first);
  const [asking, setAsking] = useState(false);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = library.filter((r) => {
    const all = `${r.refNo} ${r.title} ${r.place} ${r.summary.te} ${r.summary.en} ${r.findings.map((f) => `${f.text.te} ${f.text.en} ${f.source}`).join(" ")}`.toLowerCase();
    return (!area || r.area === area) && words.every((w) => all.includes(w));
  });
  return (
    <div className="space-y-5">
      <Card title="Approved research" bodyClassName="space-y-3">
        {library.length > 0 ? (
          <>
            <div className="flex gap-2">
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search research" placeholder="Search findings" className={cx(input, "min-w-0 flex-1")} />
              <select value={area} onChange={(e) => setArea(e.target.value as ResearchArea | "")} aria-label="Issue" className={cx(input, "w-32")}>
                <option value="">All issues</option>
                {areaKeys.map((k) => <option key={k} value={k}>{researchAreas[k]}</option>)}
              </select>
            </div>
            {!locked && <p className="text-[13px] text-muted">Findings go into: <span className="font-semibold text-ink">{target}</span></p>}
            <ul className="divide-y divide-line">
              {found.map((r) => (
                <li key={r.id} className="py-2">
                  <button type="button" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? "" : r.id)} className="flex w-full items-start gap-2 rounded-md py-1 text-left">
                    <span className="min-w-0 flex-1 text-sm font-semibold">{r.title}<span className="block text-[12px] font-normal text-muted">{[r.refNo, r.place, `${r.findings.length} finding${r.findings.length > 1 ? "s" : ""}`].filter(Boolean).join(" · ")}</span></span>
                    <ChevronDown className={cx("mt-0.5 size-4 shrink-0 text-muted transition-transform", open === r.id && "rotate-180")} />
                  </button>
                  {open === r.id && (
                    <div className="mt-2 space-y-3">
                      <p className="whitespace-pre-line text-[13px]">{r.summary.te || r.summary.en}</p>
                      {r.findings.map((f) => (
                        <div key={f.id} className="rounded-md border border-line bg-surface p-3 text-[13px]">
                          {[f.text.te, f.text.en].filter(Boolean).map((x, i) => <p key={i} className="mb-1 whitespace-pre-line">{x}</p>)}
                          <p className="text-[12px] text-muted">{findingKinds[f.kind]} · {f.source}{f.asOf && ` · ${f.asOf}`} {f.url && <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700">Open ↗</a>}</p>
                          {!locked && <button type="button" onClick={() => onAdd(r, f)} className={cx(btn, secondary, "mt-2 min-h-8 px-3 py-1")}><Plus className="size-4" /> Add</button>}
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-teal-700">
                        {!locked && r.questions.length > 0 && <button type="button" onClick={() => onQuestions(r.questions)} className="hover:underline">Add its {r.questions.length} question{r.questions.length > 1 ? "s" : ""}</button>}
                        <Link href={`/admin/research/${r.id}`} target="_blank" className="hover:underline">Open the full research ↗</Link>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {!found.length && <p className="text-[13px] text-muted">Nothing found. Try another word, or ask the Research Team below.</p>}
          </>
        ) : <p className="text-[13px] text-muted">No research is approved yet. Ask the Research Team for what this script needs.</p>}
      </Card>
      {!locked && <Card title="Something missing?" bodyClassName="space-y-3">
        {asked.map((r) => (
          <Link key={r.id} href={`/admin/research/${r.id}`} target="_blank" className="flex items-center gap-2 text-[13px] font-semibold text-teal-800 hover:underline">
            <span className="min-w-0 flex-1">{r.title}{r.due && <span className="block font-normal text-muted">Needed by {fmtDay(r.due)}</span>}</span>
            <Badge value={researchStatus[r.status].badge} label={researchStatus[r.status].label} />
          </Link>
        ))}
        {!scriptId ? <p className="text-[13px] text-muted">Save the script first. Then you can ask the Research Team from here and follow the answer.</p>
          : asking ? <AskResearch scriptId={scriptId} onDone={() => setAsking(false)} />
          : <button type="button" onClick={() => setAsking(true)} className={cx(btn, secondary)}>Ask the Research Team</button>}
      </Card>}
    </div>
  );
}
