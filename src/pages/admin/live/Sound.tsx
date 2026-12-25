import { useEffect, useRef } from "react";
import { Headphones, Mic, MicOff, Plus, Trash2, Volume2, VolumeX } from "lucide-react";
import { Card, btn, cx, input, secondary } from "../ui";
import type { Engine } from "./engine";
import { IconButton, small } from "./parts";
import { useDevices } from "./Sources";
import { hasSound, levelOf, newId, type Level, type Mic as MicType, type Scene, type Show } from "./types";

/** Microphones, and the sound of videos and shared screens, each with its own volume. */
export default function Sound({ engine, show, live, onChange }: { engine: Engine; show: Show; live: Scene | null; onChange: (fn: (s: Show) => Show) => void }) {
  const anyOn = show.mics.some((m) => engine.statusOf(m.id).status === "on");
  const devices = useDevices("audioinput", anyOn);
  const setLevel = (id: string, l: Partial<Level>) => onChange((s) => ({ ...s, levels: { ...s.levels, [id]: { ...levelOf(s, id), ...l } } }));
  const setMic = (id: string, p: Partial<MicType>) => onChange((s) => ({ ...s, mics: s.mics.map((m) => (m.id === id ? { ...m, ...p } : m)) }));
  const others = new Map(show.scenes.flatMap((s) => s.sources).filter(hasSound).filter((s) => engine.hasChannel(s.media)).map((s) => [s.media, s.name]));
  const inLive = new Set(live?.sources.flatMap((s) => (hasSound(s) && !s.hidden ? [s.media] : [])));

  const row = (id: string, name: string, mic: boolean) => {
    const l = levelOf(show, id);
    const Icon = mic ? (l.muted ? MicOff : Mic) : l.muted ? VolumeX : Volume2;
    return (
      <div>
        <div className="flex items-center gap-1">
          <IconButton label={l.muted ? `Unmute ${name}` : `Mute ${name}`} onClick={() => setLevel(id, { muted: !l.muted })}><Icon className={cx("h-4 w-4", l.muted && "text-red-700")} /></IconButton>
          <input type="range" min={0} max={2} step={0.05} value={l.gain} aria-label={`Volume of ${name}`} onChange={(e) => setLevel(id, { gain: +e.target.value })} className="min-w-0 flex-1 accent-teal-700" />
          <span className="w-11 text-right text-xs tabular-nums text-muted">{Math.round(l.gain * 100)}%</span>
          {!mic && <IconButton label={`Hear ${name} on this computer while it is live`} on={l.hear} onClick={() => setLevel(id, { hear: !l.hear })}><Headphones className="h-4 w-4" /></IconButton>}
        </div>
        <Meter engine={engine} id={id} />
      </div>
    );
  };

  return (
    <Card
      title="Sound"
      bodyClassName="!p-4 space-y-4"
      actions={
        <button
          type="button"
          onClick={() => {
            const m = { id: `mic:${newId()}`, name: show.mics.length ? `Microphone ${show.mics.length + 1}` : "Microphone", deviceId: "" };
            onChange((s) => ({ ...s, mics: [...s.mics, m] }));
            void engine.openMic(m.id, "");
          }}
          className={cx(btn, small, secondary)}
        ><Plus className="h-4 w-4" /> Microphone</button>
      }
    >
      {!show.mics.length && <p className="text-sm text-muted">No microphone yet, so nobody would hear you. Add one.</p>}
      {show.mics.map((m) => {
        const { status, error } = engine.statusOf(m.id);
        return (
          <div key={m.id} className="space-y-1.5">
            <div className="flex items-center gap-2">
              <p className="flex-1 text-sm font-medium text-ink">{m.name}</p>
              {status !== "on" && <button type="button" disabled={status === "starting"} onClick={() => void engine.openMic(m.id, m.deviceId)} className={cx(btn, small, secondary)}>Turn on</button>}
              <IconButton label={`Remove ${m.name}`} onClick={() => onChange((s) => ({ ...s, mics: s.mics.filter((x) => x.id !== m.id) }))}><Trash2 className="h-4 w-4" /></IconButton>
            </div>
            {error && <p className="text-[13px] text-red-700">{error}</p>}
            {devices.length > 1 && (
              <select
                value={m.deviceId}
                aria-label={`Which microphone is ${m.name}`}
                onChange={(e) => {
                  setMic(m.id, { deviceId: e.target.value });
                  void engine.openMic(m.id, e.target.value);
                }}
                className={cx(input, "w-full")}
              >
                <option value="">Usual microphone</option>
                {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
              </select>
            )}
            {status === "on" && row(m.id, m.name, true)}
          </div>
        );
      })}
      {[...others].map(([id, name]) => (
        <div key={id}>
          <p className="truncate text-sm font-medium text-ink">{name}{!inLive.has(id) && <span className="ml-2 text-xs font-normal text-muted">silent until it is in the live picture</span>}</p>
          {row(id, name, false)}
        </div>
      ))}
      <div className="border-t border-line pt-3">
        <p className="mb-1 text-sm font-medium text-ink">What viewers hear</p>
        <Meter engine={engine} id="all" />
      </div>
    </Card>
  );
}

/** Green is good, gold is loud, red is too loud. */
function Meter({ engine, id }: { engine: Engine; id: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = 0;
    const draw = () => {
      shown = Math.max(engine.loudness(id), shown - 0.02);
      if (bar.current) bar.current.style.clipPath = `inset(0 ${100 - shown * 100}% 0 0)`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [engine, id]);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden>
      <div ref={bar} className="h-full" style={{ background: "linear-gradient(to right, #15803d 0 75%, #e8a824 75% 92%, #b91c1c 92%)", clipPath: "inset(0 100% 0 0)" }} />
    </div>
  );
}
