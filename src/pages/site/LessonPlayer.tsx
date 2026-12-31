import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Pause, Play, RotateCcw } from "lucide-react";
import { lessonBeat, lessonStart, type Playing } from "@/actions";
import { courseText, fill } from "@/content/courses";
import type { Locale } from "@/lib/locales";
import { bigBtn, gold } from "./courseParts";

/*
 * Plays a lesson without a way to skip. The rule itself is kept on the server (server/actions/learn.ts), which counts
 * the seconds with its own clock. The player only makes the rule easy to live with: no line to drag forward, a stop
 * when the page is left, and the same place again when the member comes back.
 */

const BEAT_MS = 10_000;
/** Without an answer from the server for this long, the film waits: more than 30 seconds would not be counted. */
const PATIENCE_MS = 22_000;

type Stop = "check" | "offline" | "stale" | "error" | null;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function LessonPlayer({ course, lesson, film, lang, title, onHeard }: { course: string; lesson: string; film: Locale; lang: Locale; title: string; onHeard: () => void }) {
  const w = courseText[lang];
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [info, setInfo] = useState<Playing | null>(null);
  const [problem, setProblem] = useState("");
  const [stop, setStop] = useState<Stop>(null);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [heard, setHeard] = useState(0);
  // What the event handlers need at once, without waiting for a new drawing of the page.
  const live = useRef({ max: 0, check: null as number | null, okAt: 0, busy: false, over: false, stopped: false });

  useEffect(() => {
    let mine = true;
    void lessonStart(course, lesson, film).catch(() => null).then((r) => {
      if (!mine) return;
      if (!r || "error" in r) {
        setProblem(r ? w.errors[r.error] : w.errors.generic);
        setStop("error");
        return;
      }
      live.current = { max: r.at, check: r.check, okAt: Date.now(), busy: false, over: false, stopped: false };
      setHeard(r.at);
      setNow(r.at);
      setInfo(r);
    });
    return () => {
      mine = false;
    };
  }, [course, lesson, film, run, w]);

  const reopen = () => {
    setInfo(null);
    setStop(null);
    setProblem("");
    setPlaying(false);
    setRun((n) => n + 1);
  };

  const halt = useCallback((why: Stop) => {
    live.current.stopped = true;
    video.current?.pause();
    setStop(why);
  }, []);

  /** Tells the server how far the film has played, and does what it says. */
  const beat = useCallback(async (here = false) => {
    const v = video.current;
    const s = live.current;
    if (!info || info.free || !v || s.busy || s.over) return null;
    s.busy = true;
    const r = await lessonBeat(course, info.play, v.currentTime, here).catch(() => null);
    s.busy = false;
    if (!r) {
      if (Date.now() - s.okAt > PATIENCE_MS) halt("offline");
      return null;
    }
    if ("error" in r) {
      if (r.error === "stale") halt("stale");
      else {
        setProblem(w.errors[r.error]);
        halt("error");
      }
      return null;
    }
    s.okAt = Date.now();
    s.check = r.check;
    setHeard(r.at);
    if (r.listened) {
      s.over = true;
      onHeard();
    } else if (v.currentTime > r.at + 20) {
      // The server believes less than was played, for example after a long time without internet.
      s.max = r.at;
      v.currentTime = r.at;
    }
    return r;
  }, [info, course, halt, onHeard, w]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => void beat(), BEAT_MS);
    return () => clearInterval(t);
  }, [playing, beat]);

  // A film nobody can see is not listened to.
  useEffect(() => {
    const leave = () => document.hidden && video.current?.pause();
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, []);

  const onTime = () => {
    const v = video.current;
    const s = live.current;
    if (!v || v.seeking || !info) return;
    if (!info.free) {
      if (v.currentTime > s.max + 2) {
        v.currentTime = s.max;
        return;
      }
      s.max = Math.max(s.max, v.currentTime);
      if (s.check !== null && v.currentTime >= s.check) {
        halt("check");
        void beat();
      }
    }
    setNow(v.currentTime);
  };

  /** The end: the last seconds are counted once the server's clock has reached them too. */
  const onEnd = async () => {
    setPlaying(false);
    for (let i = 0; i < 6 && !live.current.over; i++) {
      const r = await beat();
      if (!r || r.listened) return;
      await wait(1500);
    }
  };

  const iAmHere = async () => {
    const at = live.current.check;
    for (let i = 0; i < 6; i++) {
      const r = await beat(true);
      if (r && r.check !== at) {
        live.current.stopped = false;
        setStop(null);
        void video.current?.play().catch(() => {});
        return;
      }
      if (r === null && live.current.over) return;
      await wait(700);
    }
  };

  const resume = async () => {
    setStop(null);
    live.current.stopped = false;
    live.current.okAt = Date.now();
    await beat();
    void video.current?.play().catch(() => {});
  };

  const back = () => {
    const v = video.current;
    if (v) v.currentTime = Math.max(0, v.currentTime - 10);
  };
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };

  const seconds = info?.seconds ?? 0;
  const max = Math.max(heard, now);
  const small = "grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40";
  return (
    <div>
      <div ref={frame} className="flex flex-col overflow-hidden rounded-3xl bg-teal-950 text-white">
        <div className="relative grid min-h-0 flex-1 place-items-center">
          {info ? (
            <video
              ref={video} src={info.url} playsInline preload="metadata" controls={info.free} controlsList="nodownload noplaybackrate" disablePictureInPicture disableRemotePlayback={!info.free}
              aria-label={title} className="aspect-video max-h-full w-full bg-black"
              onContextMenu={(e) => e.preventDefault()}
              onLoadedMetadata={(e) => { e.currentTarget.currentTime = info.at; }}
              onRateChange={(e) => { if (!info.free && e.currentTarget.playbackRate !== 1) e.currentTarget.playbackRate = 1; }}
              onSeeking={(e) => { if (!info.free && e.currentTarget.currentTime > live.current.max + 0.7) e.currentTarget.currentTime = live.current.max; }}
              onTimeUpdate={onTime}
              onPlay={(e) => { if (live.current.stopped) e.currentTarget.pause(); else setPlaying(true); }}
              onPause={(e) => { setPlaying(false); if (!e.currentTarget.ended) void beat(); }}
              onEnded={() => void onEnd()}
              onError={() => { setProblem(w.errors.video); halt("error"); }}
            />
          ) : <div className="aspect-video w-full" />}
          {!info && !stop && <p className="absolute text-teal-100/80">{w.loading}</p>}
          {info && !info.free && !stop && !playing && (
            <button type="button" onClick={toggle} aria-label={w.play} className="absolute grid size-20 place-items-center rounded-full bg-gold-500 text-teal-950 shadow-xl hover:bg-gold-400"><Play className="size-9 translate-x-0.5" aria-hidden /></button>
          )}
          {stop && (
            <div role="alertdialog" aria-live="assertive" className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-teal-950/92 p-5 text-center">
              <p className="max-w-md text-lg font-semibold sm:text-xl">{stop === "check" ? w.here : stop === "offline" ? w.offline : stop === "stale" ? w.stale : problem}</p>
              {stop === "check" && <p className="-mt-2 text-teal-100/80">{w.hereText}</p>}
              <button
                type="button" className={`${bigBtn} ${gold}`}
                onClick={() => void (stop === "check" ? iAmHere() : stop === "offline" ? resume() : reopen())}
              >
                {stop === "check" ? w.hereYes : stop === "stale" ? w.resume : w.tryAgain}
              </button>
            </div>
          )}
        </div>
        {info && !info.free && (
          <div className="space-y-2.5 px-4 pt-3 pb-4 sm:px-5">
            {/* A picture of how far the lesson is. It takes no clicks: there is nothing to drag. */}
            <div role="progressbar" aria-label={w.line} aria-valuemin={0} aria-valuemax={Math.round(seconds)} aria-valuenow={Math.round(now)} className="relative h-2 overflow-hidden rounded-full bg-white/15">
              <div className="absolute inset-y-0 left-0 bg-white/30" style={{ width: `${(max / seconds) * 100}%` }} />
              <div className="absolute inset-y-0 left-0 bg-gold-500" style={{ width: `${(now / seconds) * 100}%` }} />
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={toggle} disabled={!!stop} aria-label={playing ? w.pause : w.play} className={small}>{playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}</button>
              <button type="button" onClick={back} disabled={!!stop} aria-label={w.backTen} title={w.backTen} className={small}><RotateCcw className="size-5" aria-hidden /></button>
              <span className="text-[15px] tabular-nums text-teal-100">{fill(w.heard, { a: clock(now), b: clock(seconds) })}</span>
              {document.fullscreenEnabled && (
                <button type="button" aria-label={w.full} title={w.full} className={`${small} ml-auto`} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())}><Maximize className="size-5" aria-hidden /></button>
              )}
            </div>
          </div>
        )}
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">{info?.free ? w.freeNote : w.noSkip}</p>
    </div>
  );
}
