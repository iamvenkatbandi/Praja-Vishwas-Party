import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowDown, ArrowUp, CircleAlert, Film, Plus } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { addLesson, deleteCourse, moveLesson, saveCourse, saveTestQuestions, setCourseStatus } from "@/actions";
import { useView } from "@/lib/api";
import { levels, statusLabels, TEST_COUNT, TEST_PASS, testPool, type Course, type CourseStatus } from "@/lib/courses";
import { Both, QuestionList, statusTone } from "./courseParts";
import { Badge, Card, PageHead, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";
import { useLeaveGuard } from "./useLeaveGuard";

const FAILED = { error: "Could not save. Please try again." };

/** One course: its words, lessons, final test, who may see it and who is learning. */
export function CourseEdit() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { course: c, missing, canOpen, counts, learners } = useView("admin.course", { id });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<{ error?: string; lesson?: string }>) => {
    setBusy(true);
    const r = await f().catch(() => FAILED as { error?: string; lesson?: string });
    setBusy(false);
    setError(r.error || "");
    return r;
  };
  const states: [CourseStatus, string][] = [["draft", "Hide"], ["soon", "Show as coming soon"], ["open", "Open to members"], ["closed", "Close"]];
  return (
    <div className="pb-8">
      <AdminTitle title={c.title.en} />
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted"><Link href="/admin/courses" className="hover:text-teal-700">Courses</Link> / <span className="font-semibold text-ink">{c.title.en}</span></nav>
      <PageHead title={c.title.en} sub={c.title.te} actions={<Badge value={statusTone[c.status]} label={statusLabels[c.status]} />} />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <Card title="Before members can take it" className="mb-5">
        {missing.length ? (
          <ul className="grid gap-1.5 text-sm sm:grid-cols-2">{missing.slice(0, 12).map((m) => <li key={m} className="flex gap-2"><CircleAlert className="mt-0.5 size-4 shrink-0 text-gold-600" aria-hidden />{m}</li>)}{missing.length > 12 && <li className="text-muted">and {missing.length - 12} more</li>}</ul>
        ) : <p className="text-sm font-medium text-green-700">Everything is ready.</p>}
        {canOpen ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {states.filter(([s]) => s !== c.status).map(([s, label]) => (
              <button key={s} type="button" disabled={busy || (s === "open" && missing.length > 0)} onClick={() => void run(() => setCourseStatus(c.id, s))} className={cx(btn, s === "open" ? primary : secondary)}>{label}</button>
            ))}
          </div>
        ) : <p className="mt-3 text-sm text-muted">The founder opens a course to members.</p>}
      </Card>

      <Card
        title={`Lessons (${c.lessons.length})`} className="mb-5" bodyClassName="!p-0"
        actions={<button type="button" disabled={busy} onClick={() => void run(() => addLesson(c.id)).then((r) => r.lesson && navigate(`/admin/courses/${c.id}/${r.lesson}`))} className={cx(btn, secondary)}><Plus className="size-4" aria-hidden />Add a lesson</button>}
      >
        <ol className="divide-y divide-line">
          {c.lessons.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3 px-5 py-3">
              <span className="w-6 text-sm font-semibold tabular-nums text-muted">{i + 1}</span>
              <Link href={`/admin/courses/${c.id}/${l.id}`} className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-teal-800 hover:underline">{l.title.en || "New lesson"}</span>
                <span className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted">
                  <span>{l.minutes} min</span><span>{l.questions.length} questions</span>
                  <span className="inline-flex items-center gap-1"><Film className="size-3.5" aria-hidden />{[l.video.te && "Telugu", l.video.en && "English"].filter(Boolean).join(", ") || "no video"}</span>
                </span>
              </Link>
              {([[-1, ArrowUp, "up"], [1, ArrowDown, "down"]] as const).map(([by, Icon, word]) => (
                <button key={word} type="button" aria-label={`Move lesson ${i + 1} ${word}`} disabled={busy || (by < 0 ? i === 0 : i === c.lessons.length - 1)} onClick={() => void run(() => moveLesson(c.id, l.id, by))} className="rounded-md p-2 text-muted hover:bg-teal-50 disabled:opacity-30"><Icon className="size-4" aria-hidden /></button>
              ))}
            </li>
          ))}
          {!c.lessons.length && <li className="px-5 py-4 text-sm text-muted">No lessons yet.</li>}
        </ol>
      </Card>

      {/* Each part starts again only when its own saved words changed, so that saving one keeps what is typed in the other. */}
      <Details key={JSON.stringify([c.title, c.about, c.level, c.only])} course={c} />
      <Test key={JSON.stringify(c.bank)} course={c} />

      <Card title={`Learners (${counts.started})`} bodyClassName="!p-0">
        <p className="px-5 py-3 text-sm text-muted">{counts.passed} passed the final test. {counts.certificates} have the certificate.{counts.started > learners.length && ` The newest ${learners.length} are shown.`}</p>
        {learners.length > 0 && (
          <div className="overflow-x-auto border-t border-line">
            <table className={table.table}>
              <thead className={table.head}><tr>{["Member", "District", "Lessons", "Tests", "Result", "Last seen"].map((h) => <th key={h} className={table.th}>{h}</th>)}</tr></thead>
              <tbody className={table.body}>
                {learners.map((l) => (
                  <tr key={l.memberNo} className={table.row}>
                    <td className={table.td}><span className="font-medium">{l.name}</span><span className="block text-[12px] text-muted">{l.memberNo}{!l.verified && " · not verified yet"}</span></td>
                    <td className={table.td}>{l.district}</td>
                    <td className={cx(table.td, "tabular-nums")}>{l.done} of {c.lessons.length}</td>
                    <td className={cx(table.td, "tabular-nums")}>{l.tests}</td>
                    <td className={table.td}>{l.passed ? <Badge value="verified" label={`Passed ${l.score}/${TEST_COUNT}`} /> : "—"}</td>
                    <td className={cx(table.td, "text-muted")}>{fmtDate(l.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {canOpen && counts.started === 0 && (
        <button type="button" disabled={busy} onClick={() => window.confirm(`Delete the course "${c.title.en}" with its lessons and videos?`) && void run(() => deleteCourse(c.id)).then((r) => !r.error && navigate("/admin/courses"))} className={cx(btn, "mt-5 text-red-700 hover:bg-red-50")}>Delete this course</button>
      )}
    </div>
  );
}

function useSaver() {
  const [state, setState] = useState<{ busy?: boolean; error?: string; dirty?: boolean }>({});
  useLeaveGuard(!!state.dirty);
  return {
    ...state,
    touch: () => setState((s) => (s.dirty ? s : { dirty: true })),
    save: async (f: () => Promise<{ error?: string }>) => {
      setState({ busy: true, dirty: true });
      const r = await f().catch(() => FAILED as { error?: string });
      setState(r.error ? { error: r.error, dirty: true } : {});
    },
  };
}

function Details({ course: c }: { course: Course }) {
  const [title, setTitle] = useState(c.title);
  const [about, setAbout] = useState(c.about);
  const [level, setLevel] = useState(c.level);
  const [only, setOnly] = useState(c.only.join("\n"));
  const s = useSaver();
  return (
    <Card title="Name and people" className="mb-5" bodyClassName="space-y-4">
      <Both label="Name" max={120} value={title} onChange={(v) => { setTitle(v); s.touch(); }} />
      <Both label="What it teaches" long max={600} value={about} onChange={(v) => { setAbout(v); s.touch(); }} />
      <label className="block text-sm"><span className="mb-1 block font-medium">For whom</span>
        <select value={level} onChange={(e) => { setLevel(Number(e.target.value) as Course["level"]); s.touch(); }} className={input}>{([1, 2, 3] as const).map((n) => <option key={n} value={n}>{levels[n].en}</option>)}</select>
      </label>
      <label className="block text-sm"><span className="mb-1 block font-medium">Only these members <span className="font-normal text-muted">(membership numbers, one on each line. Empty = every member)</span></span>
        <textarea rows={2} value={only} onChange={(e) => { setOnly(e.target.value); s.touch(); }} placeholder="PVP-AP-000001" className={cx(input, "w-full")} />
      </label>
      <button type="button" disabled={s.busy} onClick={() => void s.save(() => saveCourse(c.id, { title, about, level, only: only.split(/[\s,;]+/).filter(Boolean) }))} className={cx(btn, primary)}>Save</button>
      {s.error && <p role="alert" className="text-sm text-red-700">{s.error}</p>}
    </Card>
  );
}

function Test({ course: c }: { course: Course }) {
  const [list, setList] = useState(c.bank);
  const [open, setOpen] = useState(false);
  const s = useSaver();
  return (
    <Card title="Final test" className="mb-5" actions={<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cx(btn, secondary)}>{open ? "Hide the questions" : "Show the questions"}</button>}>
      <p className="text-sm text-muted">Each test takes {TEST_COUNT} of {testPool({ ...c, bank: list }).length} questions in a new order: the lesson questions, and {list.length} more kept here. {TEST_PASS} right answers pass.</p>
      {open && (
        <div className="mt-4 space-y-4">
          <QuestionList list={list} max={200} onChange={(l) => { setList(l); s.touch(); }} />
          <button type="button" disabled={s.busy} onClick={() => void s.save(() => saveTestQuestions(c.id, list))} className={cx(btn, primary)}>Save the test questions</button>
          {s.error && <p role="alert" className="text-sm text-red-700">{s.error}</p>}
        </div>
      )}
    </Card>
  );
}
