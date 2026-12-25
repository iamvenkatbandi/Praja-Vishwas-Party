import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Copy, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import { Engine, worksBehindTabs } from "./live/engine";
import Output from "./live/Output";
import { IconButton, MediaControls, small } from "./live/parts";
import Preview from "./live/Preview";
import Sound from "./live/Sound";
import Sources from "./live/Sources";
import { loadShow, saveShow, tidyFiles } from "./live/store";
import { filesOf, firstShow, newId, type Scene, type Show, type Source } from "./live/types";
import { Card, PageHead, btn, cx, input, primary, secondary } from "./ui";

/** Live Manager: scenes with cameras, slides, videos and words, sent live to the party's accounts. Everything is mixed in the browser. */
export default function LiveManager() {
  const { me, ready } = useView("admin.live");
  const [first, setFirst] = useState<Show | null>(null);
  useEffect(() => {
    let alive = true;
    void loadShow(me).catch(() => undefined).then(async (s) => {
      if (s) await tidyFiles(me, filesOf(s.scenes)).catch(() => {});
      if (alive) setFirst(s?.scenes.length ? s : firstShow());
    });
    return () => {
      alive = false;
    };
  }, [me]);

  return (
    <div className="pb-8">
      <AdminTitle title="Live Manager" />
      <PageHead
        eyebrow="Outreach"
        title="Live Manager"
        sub="Prepare a scene in the preview, then put it in the live picture. Send it to YouTube and Facebook from here or through OBS. Scenes and files are kept in this browser."
      />
      {!worksBehindTabs && <p className="mb-4 rounded-md border border-gold-400 bg-gold-50 px-4 py-2.5 text-sm text-ink">Use Chrome or Edge on a computer. In this browser the live picture may freeze when you open another tab.</p>}
      {first ? <Studio user={me} ready={ready} first={first} /> : <p className="text-sm text-muted">Loading your scenes…</p>}
    </div>
  );
}

/** Changes a slide everywhere the same slides are shown. */
const turn = (media: string, at: number) => (scene: Scene): Scene => ({ ...scene, sources: scene.sources.map((s) => (s.kind === "slides" && s.media === media ? { ...s, at } : s)) });

function Studio({ user, ready, first }: { user: string; ready: boolean; first: Show }) {
  const [engine] = useState(() => new Engine());
  useSyncExternalStore(engine.subscribe, engine.snapshot);
  const [show, setShow] = useState(first);
  const [sceneId, setSceneId] = useState(first.scenes[0].id);
  const [live, setLive] = useState<Scene | null>(null);
  const [selected, setSelected] = useState("");
  const [naming, setNaming] = useState("");
  const [onAir, setOnAir] = useState(false);
  const [unsaved, setUnsaved] = useState(false);
  const scene = show.scenes.find((s) => s.id === sceneId) ?? show.scenes[0];

  useEffect(() => {
    engine.start();
    return () => engine.stop();
  }, [engine]);
  useEffect(() => engine.setShow(show, scene), [engine, show, scene]);
  useEffect(() => {
    const t = setTimeout(() => void saveShow(user, show).then(() => setUnsaved(false), () => setUnsaved(true)), 300);
    return () => clearTimeout(t);
  }, [user, show]);

  const changeScene = (id: string, fn: (s: Scene) => Scene) => setShow((x) => ({ ...x, scenes: x.scenes.map((s) => (s.id === id ? fn(s) : s)) }));
  const changeSources = (fn: (l: Source[]) => Source[]) => changeScene(scene.id, (s) => ({ ...s, sources: fn(s.sources) }));
  const take = (fadeMs: number) => {
    setLive(scene);
    engine.take(scene, fadeMs);
  };
  const adjust = (next: Scene) => {
    setLive(next);
    engine.adjust(next);
  };
  const slide = (media: string, at: number) => {
    setShow((x) => ({ ...x, scenes: x.scenes.map(turn(media, at)) }));
    if (live) adjust(turn(media, at)(live));
  };
  /** Shows or hides something in the live picture at once, and in its scene. */
  const toggleLive = (id: string) => {
    if (!live) return;
    const hidden = !live.sources.find((s) => s.id === id)?.hidden;
    const set = (s: Scene): Scene => ({ ...s, sources: s.sources.map((x) => (x.id === id ? { ...x, hidden } : x)) });
    adjust(set(live));
    changeScene(live.id, set);
  };
  const addScene = (from?: Scene) => {
    const s: Scene = { id: newId(), name: from ? `${from.name} copy` : `Scene ${show.scenes.length + 1}`, sources: from ? from.sources.map((x) => ({ ...x, id: newId() })) : [] };
    setShow((x) => ({ ...x, scenes: [...x.scenes, s] }));
    setSceneId(s.id);
    setSelected("");
  };
  const removeScene = (s: Scene) => {
    if (s.sources.length && !window.confirm(`Delete the scene "${s.name}"?`)) return;
    setShow((x) => ({ ...x, scenes: x.scenes.filter((y) => y.id !== s.id) }));
  };
  const onLive = useCallback((on: boolean) => setOnAir(on), []);
  const waiting = scene.sources.filter((s) => s.kind === "camera" && !s.hidden && engine.statusOf(s.media).status !== "on");

  return (
    <div onPointerDown={() => engine.wake()} className="space-y-5">
      {unsaved && <p role="alert" className="rounded-md bg-red-50 px-4 py-2.5 text-sm text-red-800">Your changes could not be saved in this browser. It may be out of space or in private mode.</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Preview: ${scene.name}`} bodyClassName="!p-3" actions={
          <div className="flex gap-2">
            <button type="button" onClick={() => take(0)} className={cx(btn, small, secondary)}>Cut</button>
            <button type="button" onClick={() => take(600)} className={cx(btn, small, primary)}>Fade to live</button>
          </div>
        }>
          <Preview engine={engine} scene={scene} selected={selected} onSelect={setSelected} onBox={(id, box) => changeSources((l) => l.map((s) => (s.id === id ? { ...s, box } : s)))} />
          {waiting.length > 0 && <p className="mt-2 text-[13px] text-muted">A camera in this scene is off. {waiting.map((s) => s.kind === "camera" && <button key={s.id} type="button" onClick={() => void engine.openCamera(s.media, s.deviceId)} className="font-semibold text-teal-700 underline">Turn on {s.name}</button>)}</p>}
        </Card>
        <Card title={live ? `Live picture: ${live.name}` : "Live picture"} bodyClassName="!p-3" className={onAir ? "border-red-600 ring-1 ring-red-600" : ""} actions={<span className={cx("rounded px-2 py-1 text-xs font-bold tracking-wide", onAir ? "bg-red-700 text-white" : "bg-surface text-muted")}>{onAir ? "LIVE" : "NOT LIVE"}</span>}>
          <div className="relative aspect-video overflow-hidden rounded-md bg-black">
            <canvas ref={(c) => engine.attach("live", c)} width={960} height={540} className="h-full w-full" role="img" aria-label="The live picture" />
            {!live && <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-white/80">Nothing here yet. Press Cut or Fade to live over the preview.</p>}
          </div>
          {live && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {live.sources.filter((s) => s.kind !== "color").map((s) => (
                <li key={s.id} className="flex max-w-full items-center rounded-md border border-line pl-2.5">
                  <span className={cx("truncate text-[13px]", s.hidden ? "text-muted" : "font-medium text-ink")}>{s.name}</span>
                  <MediaControls source={s} engine={engine} onSlide={slide} />
                  <IconButton label={s.hidden ? `Show ${s.name} live now` : `Hide ${s.name} live now`} onClick={() => toggleLive(s.id)}>{s.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Scenes" bodyClassName="!p-3" actions={<button type="button" onClick={() => addScene()} className={cx(btn, small, secondary)}><Plus className="h-4 w-4" /> Scene</button>}>
          <ul>
            {show.scenes.map((s) => (
              <li key={s.id} className={cx("flex items-center gap-1 rounded-md pl-2", s.id === scene.id && "bg-teal-50")}>
                {naming === s.id ? (
                  <input autoFocus value={s.name} aria-label="Name of the scene" onChange={(e) => changeScene(s.id, (x) => ({ ...x, name: e.target.value }))} onBlur={() => setNaming("")} onKeyDown={(e) => e.key === "Enter" && setNaming("")} className={cx(input, "my-1 min-w-0 flex-1")} />
                ) : (
                  <button type="button" aria-pressed={s.id === scene.id} onClick={() => { setSceneId(s.id); setSelected(""); }} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium text-ink">
                    <span className="truncate">{s.name || "No name"}</span>
                    {live?.id === s.id && <span title="In the live picture" className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-600"><span className="sr-only">In the live picture</span></span>}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center gap-1 border-t border-line pl-2 pt-2">
            <p className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{scene.name}</p>
            <IconButton label={`Rename ${scene.name}`} onClick={() => setNaming(scene.id)}><Pencil className="h-4 w-4" /></IconButton>
            <IconButton label={`Copy ${scene.name}`} onClick={() => addScene(scene)}><Copy className="h-4 w-4" /></IconButton>
            <IconButton label={`Delete ${scene.name}`} disabled={show.scenes.length === 1} onClick={() => removeScene(scene)}><Trash2 className="h-4 w-4" /></IconButton>
          </div>
        </Card>
        <Sources user={user} engine={engine} scene={scene} scenes={show.scenes} selected={selected} onSelect={setSelected} onChange={changeSources} onSlide={slide} />
        <Sound engine={engine} show={show} live={live} onChange={setShow} />
        <Output engine={engine} live={live} show={show} ready={ready} onLive={onLive} />
      </div>
    </div>
  );
}
