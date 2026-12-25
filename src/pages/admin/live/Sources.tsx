import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Camera, Eye, EyeOff, Film, Image as ImageIcon, MonitorUp, PaintBucket, Plus, Presentation, Trash2, Type, UserRound, X, type LucideIcon } from "lucide-react";
import type { ViewData } from "@server/views";
import { fetchView } from "@/lib/api";
import { Card, btn, cx, input, primary, secondary } from "../ui";
import { openSaved } from "../slides/team";
import type { Engine } from "./engine";
import { Field, IconButton, MediaControls, small } from "./parts";
import { keepFile } from "./store";
import { H, W, full, newId, palette, type Box, type Color, type Kind, type Scene, type Source, type SourceOf } from "./types";

const icons: Record<Kind, LucideIcon> = { camera: Camera, screen: MonitorUp, image: ImageIcon, slides: Presentation, video: Film, text: Type, strip: UserRound, color: PaintBucket };
const colorNames: Record<Color, string> = { teal: "Teal", gold: "Gold", white: "White", black: "Black" };

const places: [string, Box][] = [
  ["Full", full()],
  ["Left half", { x: 0, y: 0, w: W / 2, h: H }],
  ["Right half", { x: W / 2, y: 0, w: W / 2, h: H }],
  ["Small, bottom right", { x: W - 520, y: H - 310, w: 480, h: 270 }],
  ["Small, top right", { x: W - 520, y: 40, w: 480, h: 270 }],
];

const pickFiles = (accept: string, multiple: boolean) =>
  new Promise<File[]>((resolve) => {
    const i = Object.assign(document.createElement("input"), { type: "file", accept, multiple });
    i.onchange = () => resolve([...(i.files ?? [])]);
    i.oncancel = () => resolve([]);
    i.click();
  });

/** What is in the scene, front first, with the settings of the chosen thing under it. */
export default function Sources({ user, engine, scene, scenes, selected, onSelect, onChange, onSlide }: {
  user: string;
  engine: Engine;
  scene: Scene;
  scenes: Scene[];
  selected: string;
  onSelect: (id: string) => void;
  onChange: (fn: (list: Source[]) => Source[]) => void;
  onSlide: (media: string, at: number) => void;
}) {
  const [adding, setAdding] = useState(false);
  const s = scene.sources.find((x) => x.id === selected);
  const patch = (id: string, p: Partial<Source>) => onChange((list) => list.map((x) => (x.id === id ? ({ ...x, ...p } as Source) : x)));
  const move = (id: string, by: number) =>
    onChange((list) => {
      const at = list.findIndex((x) => x.id === id);
      const out = [...list];
      [out[at], out[at + by]] = [out[at + by], out[at]];
      return out;
    });
  const add = (x: Source) => {
    onChange((list) => [...list, x]);
    onSelect(x.id);
    setAdding(false);
  };

  return (
    <Card
      title={`In “${scene.name}”`}
      bodyClassName="!p-3"
      actions={<button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding} className={cx(btn, small, adding ? secondary : primary)}>{adding ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{adding ? "Close" : "Add"}</button>}
    >
      {adding && <Adding user={user} engine={engine} scene={scene} scenes={scenes} onAdd={add} />}
      {!scene.sources.length && !adding && <p className="p-2 text-sm text-muted">This scene is empty. Add a camera, slides, a video, words or a picture.</p>}
      <ul>
        {scene.sources.map((x) => {
          const Icon = icons[x.kind];
          return (
            <li key={x.id} className={cx("flex items-center gap-1 rounded-md pl-2", x.id === selected && "bg-teal-50")}>
              <button type="button" onClick={() => onSelect(x.id === selected ? "" : x.id)} aria-pressed={x.id === selected} className={cx("flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left text-sm", x.hidden ? "text-muted" : "font-medium text-ink")}>
                <Icon className="h-4 w-4 shrink-0 text-teal-700" />
                <span className="truncate">{x.name}</span>
              </button>
              <IconButton label={x.hidden ? `Show ${x.name}` : `Hide ${x.name}`} onClick={() => patch(x.id, { hidden: !x.hidden })}>{x.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</IconButton>
            </li>
          );
        }).reverse()}
      </ul>
      {s && (
        <div className="mt-3 border-t border-line pt-2">
          <div className="flex items-center gap-1 pl-2">
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{s.name}</p>
            <IconButton label="Bring forward" disabled={scene.sources.at(-1) === s} onClick={() => move(s.id, 1)}><ArrowUp className="h-4 w-4" /></IconButton>
            <IconButton label="Send back" disabled={scene.sources[0] === s} onClick={() => move(s.id, -1)}><ArrowDown className="h-4 w-4" /></IconButton>
            <IconButton label={`Remove ${s.name}`} onClick={() => onChange((list) => list.filter((y) => y.id !== s.id))}><Trash2 className="h-4 w-4" /></IconButton>
          </div>
          <Settings key={s.id} source={s} engine={engine} patch={(p) => patch(s.id, p)} onSlide={onSlide} />
        </div>
      )}
    </Card>
  );
}

function Settings({ source: s, engine, patch, onSlide }: { source: Source; engine: Engine; patch: (p: Partial<Source>) => void; onSlide: (media: string, at: number) => void }) {
  const state = "media" in s ? engine.statusOf(s.media) : null;
  const colors = (value: string, set: (c: Color) => void, none?: () => void) => (
    <select value={value} onChange={(e) => (e.target.value === "none" ? none?.() : set(e.target.value as Color))} className={cx(input, "w-full")}>
      {none && <option value="none">None</option>}
      {(Object.keys(palette) as Color[]).map((c) => <option key={c} value={c}>{colorNames[c]}</option>)}
    </select>
  );
  return (
    <div className="space-y-3 p-2">
      {state?.error && s.kind !== "camera" && s.kind !== "screen" && <p className="text-[13px] text-red-700">{state.error}</p>}
      {(s.kind === "camera" || s.kind === "screen") && <Device source={s} engine={engine} patch={patch} />}
      <MediaControls source={s} engine={engine} onSlide={onSlide} />
      {s.kind === "text" && (
        <>
          <Field label="Words"><textarea value={s.text} rows={3} onChange={(e) => patch({ text: e.target.value })} className={cx(input, "w-full")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Size"><input type="range" min={24} max={260} value={s.size} onChange={(e) => patch({ size: +e.target.value })} className="w-full accent-teal-700" /></Field>
            <Field label="Side">
              <select value={s.align} onChange={(e) => patch({ align: e.target.value as SourceOf<"text">["align"] })} className={cx(input, "w-full")}>
                <option value="left">Left</option><option value="center">Middle</option><option value="right">Right</option>
              </select>
            </Field>
            <Field label="Colour">{colors(s.color, (color) => patch({ color }))}</Field>
            <Field label="Behind the words">{colors(s.back, (back) => patch({ back }), () => patch({ back: "none" }))}</Field>
          </div>
        </>
      )}
      {s.kind === "strip" && (
        <>
          <Field label="Name"><input value={s.title} onChange={(e) => patch({ title: e.target.value })} className={cx(input, "w-full")} /></Field>
          <Field label="Post or place"><input value={s.sub} onChange={(e) => patch({ sub: e.target.value })} className={cx(input, "w-full")} /></Field>
        </>
      )}
      {s.kind === "color" && <Field label="Colour">{colors(s.color, (color) => patch({ color }))}</Field>}
      {"fit" in s && (
        <Field label="Fill the frame">
          <select value={s.fit} onChange={(e) => patch({ fit: e.target.value as "cover" })} className={cx(input, "w-full")}>
            <option value="contain">Show the whole picture</option><option value="cover">Fill it, and cut the edges</option>
          </select>
        </Field>
      )}
      {s.kind === "camera" && <Check label="Mirror" on={!!s.mirror} set={(mirror) => patch({ mirror })} />}
      {s.kind === "video" && <Check label="Play again and again" on={!!s.loop} set={(loop) => patch({ loop })} />}
      <div>
        <p className="mb-1 text-[13px] font-medium text-ink">Place</p>
        <div className="flex flex-wrap gap-1.5">
          {places.map(([name, box]) => <button key={name} type="button" onClick={() => patch({ box })} className={cx(btn, small, secondary)}>{name}</button>)}
        </div>
        <p className="mt-1.5 text-xs text-muted">You can also drag it in the preview. Hold Shift at a corner to keep its shape.</p>
      </div>
      <Field label="Name in the list"><input value={s.name} onChange={(e) => patch({ name: e.target.value })} className={cx(input, "w-full")} /></Field>
    </div>
  );
}

function Check({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-[13px] font-medium text-ink">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="h-4 w-4 accent-teal-700" /> {label}
    </label>
  );
}

/** Turns a camera or shared screen on and off, and picks the camera. */
function Device({ source: s, engine, patch }: { source: SourceOf<"camera" | "screen">; engine: Engine; patch: (p: Partial<Source>) => void }) {
  const { status, error } = engine.statusOf(s.media);
  const on = status === "on";
  const cameras = useDevices("videoinput", on);
  const open = () => (s.kind === "camera" ? engine.openCamera(s.media, s.deviceId) : engine.openScreen(s.media));
  return (
    <div className="space-y-2">
      <button type="button" disabled={status === "starting"} onClick={() => (on ? engine.turnOff(s.media) : void open())} className={cx(btn, "w-full", on ? secondary : primary)}>
        {s.kind === "camera" ? (on ? "Turn camera off" : "Turn camera on") : on ? "Stop sharing" : "Choose what to share"}
      </button>
      {error && <p className="text-[13px] text-red-700">{error}</p>}
      {s.kind === "camera" && cameras.length > 0 && (
        <Field label="Camera">
          <select
            value={s.deviceId}
            onChange={(e) => {
              const deviceId = e.target.value;
              patch({ deviceId, media: `camera:${deviceId}` });
              void engine.openCamera(`camera:${deviceId}`, deviceId);
            }}
            className={cx(input, "w-full")}
          >
            <option value="">Usual camera</option>
            {cameras.map((c) => <option key={c.deviceId} value={c.deviceId}>{c.label}</option>)}
          </select>
        </Field>
      )}
    </div>
  );
}

/** The connected cameras or microphones. Browsers give their names only after one has been allowed. */
export function useDevices(kind: MediaDeviceKind, allowed: boolean) {
  const [list, setList] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const md = navigator.mediaDevices;
    if (!md) return;
    let alive = true;
    const load = () => void md.enumerateDevices().then((all) => alive && setList(all.filter((d) => d.kind === kind && d.label && d.deviceId && !["default", "communications"].includes(d.deviceId))), () => {});
    load();
    md.addEventListener("devicechange", load);
    return () => {
      alive = false;
      md.removeEventListener("devicechange", load);
    };
  }, [kind, allowed]);
  return list;
}

type Decks = ViewData<"admin.presentations">["list"];

function Adding({ user, engine, scene, scenes, onAdd }: { user: string; engine: Engine; scene: Scene; scenes: Scene[]; onAdd: (s: Source) => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [decks, setDecks] = useState<Decks | null>(null);
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what);
    setError("");
    try {
      await fn();
    } catch {
      setError("That did not work. The file may be damaged, or this computer may be out of space.");
    }
    setBusy("");
  };
  const media = (m: string) => ({ id: newId(), media: m, box: full() });

  // Cameras, screens and files of the other scenes, to use here too.
  const here = new Set(scene.sources.map((s) => ("media" in s ? s.media : "")));
  const others = new Map(scenes.flatMap((x) => x.sources).filter((s) => "media" in s && !here.has(s.media)).map((s) => [(s as SourceOf<"video">).media, s]));

  const camera = () => {
    const first = !here.has("camera:");
    // A second camera in the scene needs its own place in the list; which camera it is, is chosen in its settings.
    const m = first ? "camera:" : `camera:new-${newId()}`;
    onAdd({ ...media(m), kind: "camera", name: first ? "Camera" : "Camera 2", deviceId: "", fit: "cover" });
    if (first && engine.statusOf(m).status !== "on") void engine.openCamera(m, "");
  };
  const screen = () => {
    const m = `screen:${newId()}`;
    onAdd({ ...media(m), kind: "screen", name: "Shared screen", fit: "contain" });
    void engine.openScreen(m);
  };
  const again = (s: Source) => {
    onAdd({ ...s, id: newId(), hidden: false });
    if (s.kind === "camera" && engine.statusOf(s.media).status !== "on") void engine.openCamera(s.media, s.deviceId);
  };
  const picture = () => run("Adding…", async () => {
    const [f] = await pickFiles("image/*", false);
    if (f) onAdd({ ...media(await keepFile(user, f)), kind: "image", name: f.name, fit: "contain" });
  });
  const video = () => run("Adding…", async () => {
    const [f] = await pickFiles("video/*,.mp4,.webm,.mov", false);
    if (f) onAdd({ ...media(await keepFile(user, f)), kind: "video", name: f.name, fit: "contain" });
  });
  const slidePictures = () => run("Adding…", async () => {
    const files = (await pickFiles("image/*", true)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const pages: string[] = [];
    for (const f of files) pages.push(await keepFile(user, f));
    if (pages.length) onAdd({ ...media(`slides:${newId()}`), kind: "slides", name: "Slides", pages, at: 0, fit: "contain" });
  });
  const deck = (id: string, name: string) => run("Drawing the slides…", async () => {
    const [d, files] = await Promise.all([openSaved(id), import("../slides/files")]);
    const pages: string[] = [];
    for (const p of await files.slidePictures(d)) pages.push(await keepFile(user, p));
    onAdd({ ...media(`slides:${newId()}`), kind: "slides", name, pages, at: 0, fit: "contain" });
  });
  const showDecks = () => run("Loading…", async () => setDecks(((await fetchView("admin.presentations", {})) as ViewData<"admin.presentations">).list));

  const items: [Kind, string, () => void][] = [
    ["camera", "Camera", camera],
    ["screen", "Screen, window or tab", screen],
    ["slides", "Slides", showDecks],
    ["video", "Video file", video],
    ["image", "Picture", picture],
    ["strip", "Name strip", () => onAdd({ id: newId(), kind: "strip", name: "Name strip", title: "Name", sub: "Post", box: { x: 90, y: 830, w: 900, h: 160 } })],
    ["text", "Words", () => onAdd({ id: newId(), kind: "text", name: "Words", text: "Write here", size: 72, align: "center", color: "white", back: "teal", box: { x: 360, y: 400, w: 1200, h: 200 } })],
    ["color", "Background colour", () => onAdd({ id: newId(), kind: "color", name: "Background", color: "teal", box: full() })],
  ];

  return (
    <div className="mb-3 rounded-md border border-line bg-surface p-3">
      {busy ? <p role="status" className="py-4 text-center text-sm text-muted">{busy}</p> : decks ? (
        <div className="space-y-1">
          <p className="mb-2 text-[13px] font-medium text-ink">Slides saved in the Presentation Maker</p>
          {!decks.length && <p className="text-[13px] text-muted">No presentation is saved for the team yet.</p>}
          <div className="max-h-52 overflow-y-auto">
            {decks.map((d) => (
              <button key={d.id} type="button" onClick={() => deck(d.id, d.name)} className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm hover:bg-white">
                <span className="truncate">{d.name}</span><span className="shrink-0 text-xs text-muted">{d.count} slides</span>
              </button>
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={slidePictures} className={cx(btn, small, secondary)}>Use pictures of slides</button>
            <button type="button" onClick={() => setDecks(null)} className={cx(btn, small, secondary)}>Back</button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            {items.map(([k, label, fn]) => {
              const Icon = icons[k];
              return <button key={k} type="button" onClick={fn} className="flex min-h-10 items-center gap-2 rounded-md border border-line bg-white px-2.5 text-left text-[13px] font-medium text-ink hover:bg-teal-50"><Icon className="h-4 w-4 shrink-0 text-teal-700" /> {label}</button>;
            })}
          </div>
          {others.size > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-[13px] font-medium text-ink">Also use here</p>
              <div className="flex flex-wrap gap-1.5">
                {[...others.values()].map((s) => <button key={s.id} type="button" onClick={() => again(s)} className={cx(btn, small, secondary, "max-w-full")}><span className="truncate">{s.name}</span></button>)}
              </div>
            </div>
          )}
        </>
      )}
      {error && <p className="mt-2 text-[13px] text-red-700">{error}</p>}
    </div>
  );
}
