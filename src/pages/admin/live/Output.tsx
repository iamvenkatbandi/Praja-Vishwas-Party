import { useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import { AppWindow, Circle, Plus, Radio, Square, Trash2 } from "lucide-react";
import type { LiveStatus } from "@server/live";
import { Card, btn, cx, input, primary, secondary } from "../ui";
import type { Engine } from "./engine";
import { Field, IconButton, small } from "./parts";
import { startRecording, type Recording } from "./record";
import { LiveError, goLive, type Sending, type Target } from "./send";
import type { Scene, Show } from "./types";

const known = [
  { name: "YouTube", server: "rtmps://a.rtmps.youtube.com/live2", where: "https://studio.youtube.com", help: "YouTube Studio > Create > Go live > Stream. Copy the stream key." },
  { name: "Facebook", server: "rtmps://live-api-s.facebook.com:443/rtmp", where: "https://www.facebook.com/live/producer", help: "Live Producer > Streaming software. Copy the stream key, and press Go live there too when the picture arrives." },
  { name: "Other", server: "", where: "", help: "Copy the server address and the stream key from the other website." },
];
type Place = Target & { id: string };
const KEY = "pvp.live.places";
const saved = (): Place[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as Place[];
  } catch {
    return [];
  }
};
const clock = (from: number, now: number) => {
  const s = Math.max(0, Math.floor((now - from) / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
};

/** Go live, record, and the clean window for OBS. */
export default function Output({ engine, live, show, ready, onLive }: { engine: Engine; live: Scene | null; show: Show; ready: boolean; onLive: (on: boolean) => void }) {
  const [places, setPlaces] = useState(saved);
  const [remember, setRemember] = useState(() => localStorage.getItem(KEY) !== null);
  const [sending, setSending] = useState<Sending | null>(null);
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [since, setSince] = useState(0);
  const [recording, setRecording] = useState<Recording | null>(null);
  const [recSince, setRecSince] = useState(0);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const current = useRef<{ sending: Sending | null; recording: Recording | null }>({ sending: null, recording: null });
  const on = !!sending;
  const silent = !show.mics.some((m) => engine.statusOf(m.id).status === "on");

  useEffect(() => {
    if (remember) localStorage.setItem(KEY, JSON.stringify(places));
    else localStorage.removeItem(KEY);
  }, [places, remember]);
  useEffect(() => {
    current.current = { sending, recording };
  }, [sending, recording]);
  // Leaving the page ends both.
  useEffect(() => () => {
    void current.current.sending?.stop();
    void current.current.recording?.stop().catch(() => {});
  }, []);
  useEffect(() => onLive(on), [on, onLive]);

  const going = on || !!recording;
  useEffect(() => {
    if (!going) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    let lock: WakeLockSentinel | undefined;
    let over = false;
    // The browser lets go of the lock when the page is behind another tab, so ask again when it is back.
    const awake = () => {
      if (document.visibilityState === "visible") void navigator.wakeLock?.request("screen").then((l) => (over ? void l.release() : (lock = l)), () => {});
    };
    awake();
    document.addEventListener("visibilitychange", awake);
    return () => {
      over = true;
      clearInterval(t);
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", awake);
      void lock?.release();
    };
  }, [going]);
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b }) => going && a.pathname !== b.pathname);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Leaving this page ends the live and the recording. Leave?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  // Asks LiveKit how the live is doing.
  useEffect(() => {
    if (!sending) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const ask = async () => {
      const s = await sending.status().catch(() => null);
      if (!alive) return;
      if (s) setStatus(s);
      if (s?.state === "failed" || s?.state === "ended") {
        void sending.stop();
        setSending(null);
        setError(s.state === "failed" ? "The live stopped because the picture could not be sent. Check the stream keys, and LiveKit's free minutes." : "The live has ended.");
        return;
      }
      timer = setTimeout(ask, s?.state === "live" ? 10_000 : 2500);
    };
    void ask();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [sending]);

  const patch = (id: string, p: Partial<Place>) => setPlaces((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const start = async () => {
    if (silent && !window.confirm("No microphone is on, so viewers will not hear you. Go live anyway?")) return;
    setBusy(true);
    setError("");
    setNote("");
    setStatus(null);
    try {
      const s = await goLive(() => engine.output(), places.map(({ name, server, key }) => ({ name, server, key })), () => {
        setSending(null);
        setError("The connection was lost and the live has stopped. Check the internet, then go live again.");
      });
      setSince(Date.now());
      setNow(Date.now());
      setSending(s);
    } catch (e) {
      setError(e instanceof LiveError ? e.message : "The live could not be started.");
    }
    setBusy(false);
  };
  const stop = async () => {
    if (!sending || !window.confirm("End the live?")) return;
    setBusy(true);
    await sending.stop();
    setSending(null);
    setNote("The live has ended.");
    setBusy(false);
  };
  const record = async () => {
    setError("");
    if (recording) return void recording.stop().catch(() => {});
    try {
      const r = await startRecording(() => engine.output());
      if (!r) return;
      setRecSince(Date.now());
      setNow(Date.now());
      setRecording(r);
      r.done.then(() => setNote("The recording is saved."), () => setError("The recording stopped, because the file could not be written. Check the free space on this computer.")).finally(() => setRecording(null));
    } catch {
      setError("This browser could not start a recording. Use Chrome or Edge.");
    }
  };
  const filled = places.length > 0 && places.every((p) => p.server.trim() && p.key.trim());

  return (
    <Card title="Send it out" bodyClassName="!p-4 space-y-5">
      {!live && <p className="rounded-md bg-gold-50 px-3 py-2 text-[13px] text-ink">First put a scene in the live picture, with Cut or Fade.</p>}
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
      {note && <p role="status" className="rounded-md bg-teal-50 px-3 py-2 text-[13px] text-teal-900">{note}</p>}

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Radio className="h-4 w-4 text-teal-700" /> Go live from here</h3>
        {!ready ? <p className="text-[13px] text-muted">This needs the LiveKit keys in the website settings. OBS, below, works without them.</p> : (
          <>
            {places.map((p, at) => {
              const k = known.find((x) => x.name === p.name) ?? known[2];
              const state = on ? (status?.targets[at]?.state ?? "waiting") : null;
              return (
                <div key={p.id} className="space-y-2 rounded-md border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-ink">{p.name}</p>
                    {state ? <span className={cx("text-[13px] font-medium", state === "live" ? "text-green-700" : state === "waiting" ? "text-muted" : "text-red-700")}>{{ live: "Receiving", waiting: "Connecting…", failed: "Not accepted: check its key", ended: "Ended" }[state]}</span>
                      : <IconButton label={`Remove ${p.name}`} onClick={() => setPlaces((l) => l.filter((x) => x.id !== p.id))}><Trash2 className="h-4 w-4" /></IconButton>}
                  </div>
                  {!on && (
                    <>
                      {k.name === "Other" && <Field label="Server address"><input value={p.server} onChange={(e) => patch(p.id, { server: e.target.value })} placeholder="rtmps://…" className={cx(input, "w-full")} /></Field>}
                      <Field label="Stream key"><input type="password" autoComplete="off" value={p.key} onChange={(e) => patch(p.id, { key: e.target.value })} className={cx(input, "w-full")} /></Field>
                      <p className="text-xs text-muted">{k.help} {k.where && <a href={k.where} target="_blank" rel="noopener noreferrer" className="font-medium text-teal-700 underline">Open {k.name}</a>}</p>
                    </>
                  )}
                </div>
              );
            })}
            {!on && (
              <div className="flex flex-wrap gap-1.5">
                {known.map((k) => <button key={k.name} type="button" disabled={places.length >= 5} onClick={() => setPlaces((l) => [...l, { id: crypto.randomUUID(), name: k.name, server: k.server, key: "" }])} className={cx(btn, small, secondary)}><Plus className="h-4 w-4" /> {k.name}</button>)}
              </div>
            )}
            {!on && places.length > 0 && (
              <label className="flex items-start gap-2 text-[13px] text-ink">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="mt-0.5 h-4 w-4 accent-teal-700" />
                <span>Remember the keys in this browser. Anyone with a key can go live on that account, so do this only on your own computer.</span>
              </label>
            )}
            {on ? (
              <button type="button" disabled={busy} onClick={stop} className={cx(btn, "w-full bg-red-700 text-white hover:bg-red-800")}><Square className="h-4 w-4" /> End the live <span className="tabular-nums">{clock(since, now)}</span></button>
            ) : (
              <button type="button" disabled={busy || !live || !filled} onClick={start} className={cx(btn, primary, "w-full")}><Radio className="h-4 w-4" /> {busy ? "Connecting…" : "Go live"}</button>
            )}
            <p className="text-xs text-muted">LiveKit gives 60 free minutes a month, however many places you send to. Tests count too. For longer lives use OBS.</p>
          </>
        )}
      </section>

      <section className="space-y-3 border-t border-line pt-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><AppWindow className="h-4 w-4 text-teal-700" /> Go live through OBS</h3>
        <CleanWindow engine={engine} disabled={!live} />
        <details className="text-[13px] text-ink">
          <summary className="cursor-pointer font-medium text-teal-800">How to set up OBS</summary>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>Install OBS from <a href="https://obsproject.com" target="_blank" rel="noopener noreferrer" className="font-medium text-teal-700 underline">obsproject.com</a>. It is free.</li>
            <li>Open the clean window here. Double-click it to fill a second screen. Do not minimise it or cover it with another window.</li>
            <li>In OBS, add a source: Window Capture, and choose “Live picture – Praja Vishwas Party”.</li>
            <li>OBS takes your microphone and the computer’s sound by itself. For a video in Live Manager, press its headphone button under Sound, so that OBS hears it.</li>
            <li>In OBS, open Settings &gt; Stream, choose YouTube or Facebook, then press Start Streaming.</li>
          </ol>
          <p className="mt-2 text-muted">The microphone volume is then set in OBS, not here.</p>
        </details>
      </section>

      <section className="space-y-2 border-t border-line pt-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><Circle className="h-4 w-4 text-teal-700" /> Record on this computer</h3>
        <button type="button" disabled={!live && !recording} onClick={record} className={cx(btn, "w-full", recording ? "bg-red-700 text-white hover:bg-red-800" : secondary)}>
          {recording ? <><Square className="h-4 w-4" /> Stop recording <span className="tabular-nums">{clock(recSince, now)}</span></> : <><Circle className="h-4 w-4" /> Record</>}
        </button>
      </section>
    </Card>
  );
}

/** A window with only the live picture, for OBS or a second screen. */
function CleanWindow({ engine, disabled }: { engine: Engine; disabled: boolean }) {
  const win = useRef<Window | null>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => () => {
    engine.attach("window", null);
    win.current?.close();
  }, [engine]);
  const open = () => {
    if (win.current && !win.current.closed) return win.current.focus();
    const w = window.open("", "", "popup,width=1280,height=720");
    setBlocked(!w);
    if (!w) return;
    win.current = w;
    const d = w.document;
    d.title = "Live picture – Praja Vishwas Party";
    d.documentElement.style.background = "#000";
    d.body.style.cssText = "margin:0;height:100vh;display:grid;place-items:center;overflow:hidden;background:#000";
    const c = d.createElement("canvas");
    [c.width, c.height] = [1280, 720];
    c.style.cssText = "width:100vw;height:100vh;object-fit:contain";
    d.body.append(c);
    c.ondblclick = () => void (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {});
    engine.attach("window", c);
    w.addEventListener("pagehide", () => engine.attach("window", null));
  };
  return (
    <>
      <button type="button" disabled={disabled} onClick={open} className={cx(btn, secondary, "w-full")}><AppWindow className="h-4 w-4" /> Open the clean window</button>
      {blocked && <p className="text-[13px] text-red-700">The browser blocked the window. Allow pop-ups for this website, then try again.</p>}
    </>
  );
}
