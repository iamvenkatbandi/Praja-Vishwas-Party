import { useState } from "react";
import { useSearchParams } from "react-router";
import { TriangleAlert } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { occasionKeys, occasions, speakerKeys, speakerKinds, type OccasionKey } from "@/content/scripts";
import { templates, type ScriptTemplate } from "@/content/scriptTemplates";
import { useView } from "@/lib/api";
import { fmtMinutes } from "@/lib/scripts";
import type { ScriptStatus } from "@/lib/types";
import { StatusFilter } from "./deskParts";
import { fmtDay, scriptStatus } from "./deskWords";
import { Badge, Card, PageHead, btn, cx, input, secondary } from "./ui";

const lengthOf = (t: ScriptTemplate) => {
  const min = t.sections.reduce((n, s) => n + s.minutes, 0);
  return `${t.sections.length} parts${min ? `, about ${fmtMinutes(min)}` : ""}`;
};

/** Script writers: start from a template, and find every script written so far. */
export default function Scripts() {
  const { scripts } = useView("admin.scripts");
  const [sp] = useSearchParams();
  // Coming from a research page: the script opens with that research beside it.
  const research = sp.get("research");
  const [show, setShow] = useState<ScriptStatus | "">("");
  const [occasion, setOccasion] = useState<OccasionKey | "">("");
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const found = scripts.filter((s) => (!show || s.status === show) && (!occasion || s.occasion === occasion) && `${s.refNo} ${s.title} ${s.speaker} ${s.createdBy}`.toLowerCase().includes(words));
  return (
    <div className="pb-8">
      <AdminTitle title="Script writing" />
      <PageHead title="Script writing" sub="Write for press meets, speeches, meetings and interviews, with approved research beside you." actions={<Link href="/admin/research" className={cx(btn, secondary)}>Research</Link>} />
      <Card title={research ? "Choose what to write. The research opens beside it" : "Start a script"} className="mb-5" bodyClassName="grid gap-6 lg:grid-cols-4">
        {speakerKeys.map((k) => (
          <section key={k} aria-label={speakerKinds[k]} className={cx(k === "leader" && "lg:col-span-2")}>
            <h3 className="mb-1 text-sm font-semibold">{speakerKinds[k]}</h3>
            <ul className={cx(k === "leader" && "sm:grid sm:grid-cols-2 sm:gap-x-6")}>
              {templates.filter((t) => t.speakerKind === k).map((t) => (
                <li key={t.key}>
                  <Link href={`/admin/scripts/new?template=${t.key}${research ? `&research=${research}` : ""}`} className="-mx-2 block rounded-md px-2 py-2 hover:bg-teal-50">
                    <span className="block text-sm font-semibold text-teal-800">{t.name}</span>
                    <span className="block text-[13px] text-muted">{t.key === "blank" ? t.about : lengthOf(t)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Card>
      <Card title={`Scripts (${found.length})`} actions={<StatusFilter value={show} onChange={setShow} options={(Object.keys(scriptStatus) as ScriptStatus[]).map((s) => ({ key: s, label: scriptStatus[s].label, count: scripts.filter((x) => x.status === s).length }))} />}>
        {scripts.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search scripts" placeholder="Search by title, speaker, number or writer" className={cx(input, "w-full sm:w-96")} />
            <select value={occasion} onChange={(e) => setOccasion(e.target.value as OccasionKey | "")} aria-label="Occasion" className={input}>
              <option value="">All occasions</option>
              {occasionKeys.map((k) => <option key={k} value={k}>{occasions[k].en}</option>)}
            </select>
          </div>
        )}
        {found.length ? (
          <ul className="divide-y divide-line">
            {found.map((s) => (
              <li key={s.id}>
                <Link href={`/admin/scripts/${s.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-teal-50/40">
                  <span className="w-24 text-sm text-muted">{s.refNo}</span>
                  <span className="min-w-52 flex-1 font-semibold text-ink">
                    {s.title}
                    <span className="block text-[13px] font-normal text-muted">{[occasions[s.occasion].en, s.speaker || speakerKinds[s.speakerKind], `written by ${s.createdBy}`].join(" · ")}</span>
                  </span>
                  {s.stale && <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-red-700"><TriangleAlert className="size-4" /> Research changed</span>}
                  {s.date && <span className="text-[13px] text-muted">{fmtDay(s.date)}</span>}
                  <Badge value={scriptStatus[s.status].badge} label={scriptStatus[s.status].label} />
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted">{scripts.length ? "Nothing found. Try another word, occasion or status." : "No scripts yet. Choose a template above to start."}</p>}
      </Card>
    </div>
  );
}
