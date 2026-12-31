import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Upload } from "lucide-react";
import Link from "@/components/Link";
import { AdminTitle } from "@/components/Meta";
import { deleteLesson, removeVideo, saveLesson, videoSent, videoUpload } from "@/actions";
import { fetchView, useView } from "@/lib/api";
import { LESSON_QUESTIONS, type Lesson } from "@/lib/courses";
import type { Locale } from "@/lib/locales";
import { Both, QuestionList } from "./courseParts";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";
import { useLeaveGuard } from "./useLeaveGuard";

/** One lesson: its words, its three questions, and its film in Telugu and English. */
export function LessonEdit() {
  const { id = "", lesson = "" } = useParams();
  const { course: c, videos } = useView("admin.course", { id });
  const i = c.lessons.findIndex((l) => l.id === lesson);
  const l = c.lessons[i];
  if (!l) return <PageHead title="Not found" sub="This lesson is not there any more." />;
  return (
    <div className="pb-8">
      <AdminTitle title={l.title.en || "New lesson"} />
      <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted"><Link href="/admin/courses" className="hover:text-teal-700">Courses</Link> / <Link href={`/admin/courses/${c.id}`} className="hover:text-teal-700">{c.title.en}</Link> / <span className="font-semibold text-ink">Lesson {i + 1}</span></nav>
      <PageHead title={`${i + 1}. ${l.title.en || "New lesson"}`} sub={l.title.te} />
      <Card title="Videos" className="mb-5" bodyClassName="space-y-4">
        {!videos && <p className="text-sm text-muted">The video store is not set up yet, so no video can be sent.</p>}
        <div className="grid gap-4 md:grid-cols-2">{(["te", "en"] as const).map((k) => <VideoBox key={k} course={c.id} lesson={l} lang={k} on={videos} />)}</div>
        <p className="text-[13px] text-muted">MP4, best at 480p, at most 100 MB. The free store holds 1 GB in all, about 40 lessons of 25 MB. One language is enough to open the lesson. With a new video, members who had not finished the old one start it again.</p>
      </Card>
      <Words key={l.id} course={c.id} lesson={l} />
    </div>
  );
}

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Reads how long a film is. A film this browser cannot show would not play on members' phones either. */
function lengthOf(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const end = (f: () => void) => { URL.revokeObjectURL(url); f(); };
    v.preload = "metadata";
    v.onloadedmetadata = () => end(() => (v.videoWidth && Number.isFinite(v.duration) ? resolve(v.duration) : reject(new Error("type"))));
    v.onerror = () => end(() => reject(new Error("type")));
    v.src = url;
  });
}

function send(url: string, file: File, onShare: (n: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", "video/mp4");
    x.upload.onprogress = (e) => e.lengthComputable && onShare(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(String(x.status))));
    x.onerror = () => reject(new Error("network"));
    x.send(file);
  });
}

function VideoBox({ course, lesson: l, lang, on }: { course: string; lesson: Lesson; lang: Locale; on: boolean }) {
  const v = l.video[lang];
  const name = lang === "te" ? "Telugu" : "English";
  const [share, setShare] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  useLeaveGuard(share !== null);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setUrl("");
    let seconds: number;
    try {
      seconds = await lengthOf(file);
    } catch {
      return setError("This file cannot be played. Save the video as MP4 (H.264) and try again.");
    }
    setShare(0);
    try {
      const to = await videoUpload(course, l.id, lang, file.size);
      if ("error" in to) throw new Error(to.error);
      await send(to.url, file, setShare).catch(() => { throw new Error("The video could not be sent. Check the internet and try again."); });
      const r = await videoSent(course, l.id, lang, to.key, seconds);
      if (r.error) throw new Error(r.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send the video.");
    }
    setShare(null);
  };
  const watch = () => void fetchView("admin.courseVideo", { id: course, lesson: l.id, lang }).then((d) => setUrl((d as { url: string }).url), () => setError("The video could not be opened."));
  return (
    <section aria-label={`${name} video`} className="rounded-lg border border-line p-4">
      <h3 className="text-sm font-semibold">{name}</h3>
      <p className="mt-1 text-sm text-muted">{v ? `${clock(v.seconds)} long, ${mb(v.bytes)}, sent by ${v.by}` : "No video yet"}</p>
      {url && <video src={url} controls className="mt-3 aspect-video w-full rounded-md bg-black" />}
      {share !== null ? (
        <div className="mt-3" role="status">
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-teal-700" style={{ width: `${share * 100}%` }} /></div>
          <p className="mt-1 text-[13px] text-muted">Sending, {Math.round(share * 100)}%. Keep this page open.</p>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <label className={cx(btn, v ? secondary : primary, "cursor-pointer", !on && "pointer-events-none opacity-50")}>
            <Upload className="size-4" aria-hidden />{v ? "Replace" : "Send a video"}
            <input type="file" accept="video/mp4" disabled={!on} className="sr-only" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {v && on && !url && <button type="button" onClick={watch} className={cx(btn, secondary)}>Watch</button>}
          {v && <button type="button" onClick={() => window.confirm(`Delete the ${name} video of this lesson?`) && void removeVideo(course, l.id, lang).then((r) => setError(r.error || ""), () => setError("Could not delete."))} className={cx(btn, "text-red-700 hover:bg-red-50")}>Delete</button>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </section>
  );
}

function Words({ course, lesson: l }: { course: string; lesson: Lesson }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(l.title);
  const [about, setAbout] = useState(l.about);
  const [minutes, setMinutes] = useState(l.minutes);
  const [questions, setQuestions] = useState(l.questions);
  const [state, setState] = useState<{ busy?: boolean; error?: string; saved?: boolean; dirty?: boolean }>({});
  useLeaveGuard(!!state.dirty);
  const touch = <T,>(set: (v: T) => void) => (v: T) => { set(v); setState({ dirty: true }); };
  // A film sets the minutes itself.
  const length = l.video.te || l.video.en ? l.minutes : minutes;
  const save = async () => {
    setState({ busy: true, dirty: true });
    const r = await saveLesson(course, l.id, { title, about, minutes: length, questions }).catch(() => ({ error: "Could not save. Please try again." }) as { error?: string });
    setState(r.error ? { error: r.error, dirty: true } : { saved: true });
  };
  const remove = async () => {
    if (!window.confirm("Delete this lesson with its questions and videos?")) return;
    const r = await deleteLesson(course, l.id).catch(() => ({ error: "Could not delete. Please try again." }) as { error?: string });
    if (r.error) setState({ error: r.error });
    else navigate(`/admin/courses/${course}`);
  };
  return (
    <>
      <Card title="Words" className="mb-5" bodyClassName="space-y-4">
        <Both label="Name" max={140} value={title} onChange={touch(setTitle)} />
        <Both label="What it teaches" long max={2000} value={about} onChange={touch(setAbout)} />
        <label className="block text-sm"><span className="mb-1 block font-medium">Minutes</span>
          <input type="number" min={1} max={60} value={length} disabled={!!(l.video.te || l.video.en)} onChange={(e) => touch(setMinutes)(Number(e.target.value))} className={cx(input, "w-24")} />
        </label>
      </Card>
      <Card title={`Questions after the lesson (${questions.length} of ${LESSON_QUESTIONS})`} className="mb-5">
        <p className="mb-4 text-sm text-muted">Mark the right answer with the dot. Members must answer all three correctly. The answers never leave the server before that.</p>
        <QuestionList list={questions} max={LESSON_QUESTIONS} onChange={touch(setQuestions)} />
      </Card>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={state.busy} onClick={() => void save()} className={cx(btn, primary)}>Save the lesson</button>
        <button type="button" onClick={() => void remove()} className={cx(btn, "text-red-700 hover:bg-red-50")}>Delete the lesson</button>
        {state.saved && <p role="status" className="text-sm font-medium text-green-700">Saved</p>}
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      </div>
    </>
  );
}
