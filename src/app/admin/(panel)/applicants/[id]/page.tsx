import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin, can, mask } from "@/lib/auth";
import { read, tx, audit } from "@/lib/db";
import { moveApplication, scoreApplication, addApplicationNote } from "../../../actions";
import { Card, PageHead, btn, input, fmtDate } from "../../../ui";
import { stageCols, roleTitle } from "../stages";

export const metadata = { title: "Application" };

const criteria = [
  ["commitment", "Commitment"],
  ["experience", "Experience"],
  ["communication", "Communication"],
  ["integrity", "Integrity"],
  ["network", "Local network"],
] as const;

export default async function AppPage({ params }: PageProps<"/admin/applicants/[id]">) {
  const u = await requireAdmin(["founder", "state_coordinator", "recruitment_panel"]);
  const { id } = await params;
  const a = await read((db) => db.applications.find((x) => x.id === id));
  if (!a) notFound();
  await tx((db) => audit(db, { actor: u.email, action: "application.view", target: a.appNo }));
  const mine = a.scores.find((s) => s.by === u.name);
  const allIn = a.scores.length >= 2 || can.decideApplicants(u);
  return (
    <div className="pb-16">
      <PageHead title={a.name} sub={`${a.appNo} · ${roleTitle(a.role)} · applied ${fmtDate(a.createdAt)}`} actions={<Link href="/admin/applicants" className="text-teal-700 font-semibold">← Board</Link>} />
      <div className="px-6 lg:px-10 grid xl:grid-cols-[1.3fr_1fr] gap-5">
        <div className="space-y-5">
          <Card title="Application">
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-muted">Mobile</dt><dd className="font-medium">{mask(a.mobile, u)}</dd></div>
              <div><dt className="text-muted">Email</dt><dd className="font-medium">{a.email ? mask(a.email, u) : "—"}</dd></div>
              <div><dt className="text-muted">Area</dt><dd className="font-medium">{a.district}, {a.state}</dd></div>
              <div><dt className="text-muted">Voter ID</dt><dd className="font-medium">{a.epic || "—"}</dd></div>
              <div><dt className="text-muted">Occupation</dt><dd className="font-medium">{a.occupation || "—"}</dd></div>
              <div><dt className="text-muted">Declarations</dt><dd className="font-medium">No cases, no other party, information true: confirmed</dd></div>
            </dl>
            <h3 className="mt-6 font-semibold">Why this role</h3>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{a.statement}</p>
            {a.experience && (<><h3 className="mt-5 font-semibold">Experience</h3><p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{a.experience}</p></>)}
            <div className="mt-5 flex flex-wrap gap-4 text-sm">
              {a.profileUrl && <a href={a.profileUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-teal-700 font-semibold underline">Profile link</a>}
              {a.videoUrl && <a href={a.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-teal-700 font-semibold underline">Video</a>}
            </div>
          </Card>
          <Card title="Scores">
            {!allIn ? (
              <p className="text-sm text-muted">Other panel scores stay hidden until at least two reviewers have scored.</p>
            ) : a.scores.length === 0 ? (
              <p className="text-sm text-muted">No scores yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-muted"><tr><th className="py-1">Reviewer</th>{criteria.map(([, l]) => <th key={l} className="py-1">{l}</th>)}</tr></thead>
                <tbody>
                  {a.scores.map((s) => (
                    <tr key={s.by} className="border-t border-line"><td className="py-2 font-medium">{s.by}</td>{criteria.map(([k]) => <td key={k} className="py-2">{s[k]}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
        <div className="space-y-5">
          <Card title="Stage">
            <form action={moveApplication} className="grid grid-cols-2 gap-2">
              <input type="hidden" name="id" value={a.id} />
              {[...stageCols, ["talent_pool", "Talent pool"] as const, ["rejected", "Not selected"] as const].map(([v, l]) => {
                const locked = (v === "onboarded" || v === "rejected") && !can.decideApplicants(u);
                return (
                  <button key={v} name="stage" value={v} disabled={locked} title={locked ? "Founder decides" : undefined} className={`${btn} text-left ${a.stage === v ? "bg-teal-700 text-white" : "bg-teal-50 hover:bg-teal-100"}`}>
                    {l}
                  </button>
                );
              })}
            </form>
          </Card>
          <Card title="Your scorecard (1 to 5)">
            <form action={scoreApplication} className="space-y-3">
              <input type="hidden" name="id" value={a.id} />
              {criteria.map(([k, l]) => (
                <label key={k} className="flex items-center justify-between gap-3 text-sm">
                  {l}
                  <select name={k} defaultValue={mine?.[k] ?? 3} className={input}>
                    {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              ))}
              <textarea name="comment" defaultValue={mine?.comment} rows={2} placeholder="Comment" className={`${input} w-full`} />
              <button className={`${btn} bg-ink text-white`}>{mine ? "Update score" : "Save score"}</button>
            </form>
          </Card>
          <Card title="Notes">
            <form action={addApplicationNote} className="space-y-2">
              <input type="hidden" name="id" value={a.id} />
              <textarea name="text" rows={2} className={`${input} w-full`} placeholder="Interview notes, references, checks" />
              <button className={`${btn} bg-ink text-white`}>Add note</button>
            </form>
            <ul className="mt-4 space-y-2 text-sm">
              {a.notes.map((n, i) => (
                <li key={i} className="rounded-xl bg-paper p-3"><p>{n.text}</p><p className="text-[12px] text-muted mt-1">{n.by} · {fmtDate(n.at)}</p></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
