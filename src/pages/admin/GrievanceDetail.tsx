import { useParams } from "react-router";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import en from "@/content/en";
import { passToFarmers, passToProfessionals, passToStudents, passToTraders, passToWomen, passToWorkers, passToYouth, updateGrievance } from "@/actions";
import { farmTypes } from "@/lib/farmers";
import { proTypes } from "@/lib/professionals";
import { womenTypes } from "@/lib/women";
import { traderTypes } from "@/lib/traders";
import { workerTypes } from "@/lib/workers";
import { studentTypes } from "@/lib/students";
import { youthNewTypes, youthTypes } from "@/lib/youth";
import { Field } from "./deskParts";
import { ActForm } from "./legalParts";
import { Badge, Card, PageHead, btn, fmtDate, grvBadge, input, MobileStatus } from "./ui";

const statusLabel = en.grievance.statusNames;
const catLabel = en.grievance.categories as Record<string, string>;

export default function GrievanceDetail() {
  const { id } = useParams();
  const { g, canPass, canPassPro, canPassWomen, canPassWorkers, canPassTraders } = useView("admin.grievance", { id });
  return (
    <div className="pb-8">
      <AdminTitle title={g.ticketNo} />
      <PageHead
        title={`${g.ticketNo} · ${catLabel[g.category] || g.category}`}
        sub={`Filed ${fmtDate(g.createdAt)} · last change ${fmtDate(g.updatedAt)}`}
        actions={<Link href="/admin/grievances" className="text-teal-700 font-semibold">← Grievance desk</Link>}
      />
      <div className="grid xl:grid-cols-[1fr_400px] gap-6 items-start">
        <div className="space-y-6">
          <Card title="Complaint">
            <p className="whitespace-pre-line text-[15px] leading-relaxed">{g.description}</p>
            <dl className="mt-6 grid sm:grid-cols-2 gap-4 text-sm">
              <div><dt className="text-muted">Name</dt><dd className="font-semibold">{g.name}</dd></div>
              <div><dt className="text-muted">Mobile</dt><dd className="font-semibold">{g.mobile}<MobileStatus mobile={g.mobile} verified={g.mobileVerified} /></dd></div>
              <div><dt className="text-muted">Place</dt><dd className="font-semibold">{[g.village, g.mandal, g.district, g.state].filter(Boolean).join(", ")}</dd></div>
              <div><dt className="text-muted">Language</dt><dd className="font-semibold">{g.language === "te" ? "Telugu" : "English"}</dd></div>
            </dl>
          </Card>
          <Card title="History">
            {g.notes.length ? (
              <ol className="space-y-3">
                {g.notes.map((n, i) => (
                  <li key={i} className="border-l-2 border-teal-200 pl-4">
                    <p className="text-[13px] text-muted">{n.by} · {fmtDate(n.at)}</p>
                    <p className="whitespace-pre-line">{n.text}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="text-muted">No activity yet.</p>}
          </Card>
        </div>
        <div className="space-y-6">
        <Card title="Update">
          <div className="mb-4"><Badge value={grvBadge[g.status]} label={statusLabel[g.status]} /></div>
          <form key={g.updatedAt} action={updateGrievance} className="space-y-3">
            <input type="hidden" name="id" value={g.id} />
            <label className="block text-sm font-semibold">Status
              <select name="status" defaultValue={g.status} className={`${input} w-full mt-1 font-normal`}>
                {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Handled by
              <input name="assignedTo" defaultValue={g.assignedTo} placeholder="Name of the team member" className={`${input} w-full mt-1 font-normal`} />
            </label>
            <label className="block text-sm font-semibold">Public update <span className="font-normal text-muted">(the person sees this)</span>
              <textarea name="publicUpdate" rows={3} defaultValue={g.publicUpdate} className={`${input} w-full mt-1 font-normal`} placeholder="e.g. We met the Mandal Revenue Officer on 20 Dec. Survey ordered." />
            </label>
            <label className="block text-sm font-semibold">Internal note <span className="font-normal text-muted">(team only)</span>
              <textarea name="note" rows={3} className={`${input} w-full mt-1 font-normal`} />
            </label>
            <button className={`${btn} bg-teal-800 text-white hover:bg-teal-900`}>Save</button>
          </form>
        </Card>
        {g.passedTo ? (
          <Card title={g.passedWing ?? (g.passedTo.startsWith("ST") ? "Students Wing" : g.passedTo.startsWith("YW") ? "Youth Wing" : "Farmers' Wing")}><p className="text-sm">The wing has this as <b>{g.passedTo}</b>. When it closes the record, the answer comes to this ticket by itself.</p></Card>
        ) : canPass && (
          <Card title="Is it for one of the wings?">
            <p className="mb-3 text-sm text-muted">Pass it to the right wing. The person keeps ticket {g.ticketNo}.</p>
            {([["Farmers' Wing", passToFarmers, farmTypes], ["Students Wing", passToStudents, studentTypes], ["Youth Wing", passToYouth, canPassWorkers ? youthNewTypes : youthTypes], ...(canPassPro ? [["Professionals' Wing", passToProfessionals, proTypes] as const] : []), ...(canPassWomen ? [["Women's Wing", passToWomen, womenTypes] as const] : []), ...(canPassWorkers ? [["Workers' Wing", passToWorkers, workerTypes] as const] : []), ...(canPassTraders ? [["Traders' Wing", passToTraders, traderTypes] as const] : [])] as const).map(([wing, run, types]) => (
              <ActForm key={wing} run={run} hidden={{ id: g.id }} button={`Pass to the ${wing}`} tone="secondary" className="space-y-3 border-t border-line py-4 first-of-type:border-t-0 first-of-type:pt-0 last-of-type:pb-0">
                <Field label={`${wing}: what it is about`}><select name="type" required defaultValue="" className={`${input} w-full`}><option value="" disabled>Choose</option>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              </ActForm>
            ))}
          </Card>
        )}
        </div>
      </div>
    </div>
  );
}
