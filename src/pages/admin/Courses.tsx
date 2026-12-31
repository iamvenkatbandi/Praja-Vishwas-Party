import { useState } from "react";
import { useNavigate } from "react-router";
import { Award, GraduationCap, Plus, Users } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { addCourse } from "@/actions";
import { useView } from "@/lib/api";
import { levels, statusLabels, TEST_POOL } from "@/lib/courses";
import { CertificateSample, statusTone } from "./courseParts";
import { Badge, Card, PageHead, StatCard, btn, cx, input, primary, table } from "./ui";

/** Every course of the party school, for the Training Team. */
export function Courses() {
  const { on, videos, courses } = useView("admin.courses");
  const sum = (k: "started" | "certificates") => courses.reduce((n, c) => n + c[k], 0);
  return (
    <div className="pb-8">
      <AdminTitle title="Courses" />
      <PageHead title="Courses" sub="Video lessons for members. A lesson counts only when it was heard to the end, and the certificate comes only after the final test. Nobody can give one by hand." actions={<CertificateSample />} />
      {!on && <Notice title="One step is left before courses can be used">Run <code>supabase/migrations/014_pvp_courses.sql</code> once in the Supabase SQL editor. Until then members do not see the Courses page.</Notice>}
      {!videos && <Notice title="The video store is not set up yet">Videos can be sent once these four settings are in Vercel: R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY. You can write lessons and questions before that.</Notice>}
      {on && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            <StatCard label="Open courses" value={courses.filter((c) => c.status === "open").length} hint={`${courses.length} in the plan`} icon={<GraduationCap className="size-4" />} tone="dark" />
            <StatCard label="Courses started" value={sum("started")} icon={<Users className="size-4" />} />
            <StatCard label="Certificates" value={sum("certificates")} icon={<Award className="size-4" />} />
          </div>
          {([1, 2, 3] as const).map((level) => {
            const list = courses.filter((c) => c.level === level);
            return list.length > 0 && (
              <section key={level} className="mb-6">
                <h2 className="mb-2 font-display text-base font-semibold">{levels[level].en}</h2>
                <div className={table.wrap}>
                  <table className={table.table}>
                    <thead className={table.head}><tr>{["Course", "State", "Lessons", "Videos", "Questions", "Started", "Certificates"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr></thead>
                    <tbody className={table.body}>
                      {list.map((c) => (
                        <tr key={c.id} className={table.row}>
                          <td className={cx(table.td, "min-w-60")}><Link href={`/admin/courses/${c.id}`} className="font-semibold text-teal-800 hover:underline">{c.title.en}</Link><span className="block text-[13px] text-muted">{c.title.te}{c.only > 0 && ` · only ${c.only} chosen members`}</span></td>
                          <td className={table.td}><Badge value={statusTone[c.status]} label={statusLabels[c.status]} /></td>
                          <td className={cx(table.td, "tabular-nums")}>{c.lessons}{c.lessons > 0 && <span className="text-muted"> · {c.minutes} min</span>}</td>
                          <td className={cx(table.td, "tabular-nums")}>{c.videos} of {c.lessons}</td>
                          <td className={cx(table.td, "tabular-nums")} title={`The final test needs ${TEST_POOL}`}>{c.questions}</td>
                          <td className={cx(table.td, "tabular-nums")}>{c.started}</td>
                          <td className={cx(table.td, "tabular-nums")}>{c.certificates}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
          <AddCourse />
        </>
      )}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm"><p className="font-semibold">{title}</p><p className="mt-1">{children}</p></div>;
}

function AddCourse() {
  const navigate = useNavigate();
  const [en, setEn] = useState("");
  const [te, setTe] = useState("");
  const [error, setError] = useState("");
  const add = async () => {
    const r = await addCourse({ en, te }).catch(() => ({ error: "Could not save. Please try again.", id: undefined }));
    if (r.id) navigate(`/admin/courses/${r.id}`);
    else setError(r.error || "");
  };
  return (
    <Card title="Add a course">
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <input value={en} onChange={(e) => setEn(e.target.value)} required maxLength={120} aria-label="Name in English" placeholder="Name in English" className={cx(input, "min-w-0 flex-1 basis-56")} />
        <input value={te} onChange={(e) => setTe(e.target.value)} maxLength={120} aria-label="Name in Telugu" placeholder="Name in Telugu" className={cx(input, "min-w-0 flex-1 basis-56")} />
        <button className={cx(btn, primary)}><Plus className="size-4" aria-hidden />Add</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </Card>
  );
}
