import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { read, tx, audit } from "@/lib/db";
import { requireAdmin, can, inScope, mask } from "@/lib/auth";
import en from "@/content/en";
import { updateGrievance } from "../../../content-actions";
import { Badge, Card, PageHead, btn, fmtDate, grvBadge, input } from "../../../ui";

const statusLabel = en.grievance.statusNames;
const catLabel = en.grievance.categories as Record<string, string>;

export default async function GrievanceDetail({ params }: PageProps<"/admin/grievances/[id]">) {
  const u = await requireAdmin();
  if (!can.grievances(u)) redirect("/admin");
  const { id } = await params;
  const g = await read((db) => db.grievances.find((x) => x.id === id));
  if (!g || !inScope(u, g)) notFound();
  await tx((db) => audit(db, { actor: u.email, action: "grievance.view", target: g.ticketNo }));
  return (
    <div className="pb-16">
      <PageHead
        title={`${g.ticketNo} · ${catLabel[g.category] || g.category}`}
        sub={`Filed ${fmtDate(g.createdAt)} · last change ${fmtDate(g.updatedAt)}`}
        actions={<Link href="/admin/grievances" className="text-teal-700 font-semibold">← Grievance desk</Link>}
      />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1fr_400px] gap-6 items-start">
        <div className="space-y-6">
          <Card title="Complaint">
            <p className="whitespace-pre-line text-[15px] leading-relaxed">{g.description}</p>
            <dl className="mt-6 grid sm:grid-cols-2 gap-4 text-sm">
              <div><dt className="text-muted">Name</dt><dd className="font-semibold">{g.name}</dd></div>
              <div><dt className="text-muted">Mobile</dt><dd className="font-semibold">{mask(g.mobile, u)}</dd></div>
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
        <Card title="Update">
          <div className="mb-4"><Badge value={grvBadge[g.status]} label={statusLabel[g.status]} /></div>
          <form action={updateGrievance} className="space-y-3">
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
            <button className={`${btn} bg-teal-700 text-white hover:bg-teal-800`}>Save</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
