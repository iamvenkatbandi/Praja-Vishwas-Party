import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowDown, ArrowUp, Clapperboard, Download, FilePlus2, Mic, Play, Plus, Save, Square, Upload, Wand2, X } from "lucide-react";
import { AdminTitle } from "@/components/Meta";
import { useView } from "@/lib/api";
import type { VideoLine, VideoProject, VideoSettings } from "@/lib/types";
import { deleteVideo, recordVideoExport, saveVideo } from "@/actions";
import { download, fileSafe } from "./docs/canvas";
import { cleanSpeech, wav, RATE } from "./studio/audio";
import { MAX_TALK_SECONDS, moveLips, savedKey, saveKey, speak, voices } from "./studio/spaces";
import { drop, find, keep, type TalkClip, type Take } from "./studio/store";
import { labelOf, makeVideo, preview, studioFace, type Look, type Made } from "./studio/render";
import { Card, PageHead, btn, cx, fmtDate, input, primary, secondary, table } from "./ui";

/** Video studio: a Telugu script becomes a captioned video with a Telugu voice, made in the browser at no cost. */
export default function VideoStudio() {
  // The open script is in the #, not the ?: a new ? remounts the page, which would stop a video being made.
  const id = useLocation().hash.slice(1);
  const navigate = useNavigate();
  const open = (scriptId: string, replace = false) => {
    void navigate({ hash: scriptId }, { replace });
    if (!replace) window.scrollTo(0, 0);
  };
  const { videos } = useView("admin.videos");
  const current = videos.find((v) => v.id === id) || null;
  // A new script keeps its editor (and the voices in it) when its first save gives it an id.
  const [draft, setDraft] = useState(() => ({ key: crypto.randomUUID(), savedAs: "" }));
  const newScript = () => {
    setDraft({ key: crypto.randomUUID(), savedAs: "" });
    open("");
  };

  return (
    <div className="pb-8">
      <AdminTitle title="Video studio" />
      <PageHead
        eyebrow="Outreach"
        title="Video studio"
        sub="Write what should be said in Telugu, make the voice, and get a video with captions, ready for Instagram, YouTube and WhatsApp. It is made on this computer and costs nothing."
        actions={<button type="button" onClick={newScript} className={`${btn} ${secondary}`}><FilePlus2 className="h-4 w-4" /> New video</button>}
      />
      <Editor
        key={current && current.id !== draft.savedAs ? current.id : draft.key}
        project={current}
        onSaved={(newId) => {
          if (!current) setDraft((d) => ({ ...d, savedAs: newId }));
          open(newId, true);
        }}
      />
      <Card title={`Saved videos (${videos.length})`} className="mt-6" bodyClassName="p-0">
        {videos.length ? (
          <div className="relative overflow-x-auto">
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th className={table.th}>Title</th>
                  <th className={table.th}>Lines</th>
                  <th className={table.th}>Last changed</th>
                  <th className={table.th}>Last made</th>
                  <th className={table.th}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className={table.body}>
                {videos.map((v) => (
                  <tr key={v.id} className={cx(table.row, v.id === id && "bg-teal-50/60")}>
                    <td className={cx(table.td, "font-semibold")}>{v.title}</td>
                    <td className={table.td}>{v.lines.length}</td>
                    <td className={cx(table.td, "whitespace-nowrap text-muted")}>{fmtDate(v.updatedAt)}</td>
                    <td className={cx(table.td, "whitespace-nowrap text-muted")}>{v.exports[0] ? `${fmtDate(v.exports[0].at)} by ${v.exports[0].by}` : "Not yet"}</td>
                    <td className={cx(table.td, "whitespace-nowrap text-right")}>
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => open(v.id)} className={`${btn} ${secondary} min-h-8 py-1 text-xs`}>Open</button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete "${v.title}"? The script and its record of made videos cannot be brought back.`)) return;
                            await deleteVideo(v.id);
                            await Promise.all([...v.lines.flatMap((l) => [drop(`take:${l.id}`), drop(`talk:${l.id}`)]), drop(`own:${v.id}`)]);
                            if (v.id === id) newScript();
                          }}
                          className={`${btn} min-h-8 border border-red-200 bg-white py-1 text-xs text-red-700 hover:bg-red-50`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-5 text-sm text-muted">No videos yet. Write one above and press Save.</p>
        )}
      </Card>
    </div>
  );
}

const line = (te = "", en = ""): VideoLine => ({ id: crypto.randomUUID(), te, en });

const example = () => [
  line("నమస్కారం అండి. నేను, ప్రజా గొంతు.", "Namaskaram. I am Praja Gonthu, the People's Voice."),
  line("ఇక్కడ ముఖ్యం నా ముఖం కాదండి. మీ సమస్యలు.", "What matters here is not my face. It is your problems."),
  line("మీ ఊరిలో ఏ సమస్య ఉందో, కామెంట్ లో చెప్పండి.", "Tell us in the comments what problem your village faces."),
];

const fresh = (): VideoSettings & { title: string; lines: VideoLine[] } => ({
  title: "",
  lines: [line()],
  presenter: "masked",
  format: "vertical",
  voice: voices[0].id,
  realFootage: false,
  madeBy: "Praja Vishwas",
  endCard: true,
  endTitle: "ప్రజా విశ్వాస్",
  endText: "నిజాయితీ పాలన కోసం ప్రజా ఉద్యమం",
  endAction: "ఫాలో అవ్వండి · Follow us",
});

const presenters = [
  { id: "masked", name: "Masked man", note: "Works with any words", img: "/studio/masked.jpg" },
  { id: "studio", name: "Studio man", note: "Lips move with the voice (trial)", img: "/studio/studio-man-thumb.jpg" },
  { id: "own", name: "My own", note: "A picture or clip from this computer", img: "" },
] as const;

const labelCls = "block text-sm font-semibold text-ink";
const field = `${input} mt-1 w-full font-normal`;
const small = `${btn} ${secondary} min-h-8 px-2.5 py-1 text-xs`;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function Editor({ project, onSaved }: { project: VideoProject | null; onSaved: (id: string) => void }) {
  const [v, setV] = useState(() => {
    if (!project) return fresh();
    const { title, lines, presenter, format, voice, realFootage, madeBy, endCard, endTitle, endText, endAction } = project;
    return { title, lines, presenter, format, voice, realFootage, madeBy, endCard, endTitle, endText, endAction };
  });
  const [savedText, setSavedText] = useState(() => (project ? JSON.stringify(v) : ""));
  const [takes, setTakes] = useState<Record<string, Take>>({});
  const [own, setOwn] = useState<{ blob: Blob; isVideo: boolean }>();
  const [busy, setBusy] = useState("");
  const [part, setPart] = useState(0);
  const [error, setError] = useState("");
  const [made, setMade] = useState<(Made & { url: string }) | null>(null);
  const [at, setAt] = useState(0);
  const [pasting, setPasting] = useState(false);
  const [canStop, setCanStop] = useState(false);
  const cancel = useRef<AbortController | null>(null);
  // Several steps run one after another without a redraw in between, so the newest sounds are also kept here.
  const latest = useRef(takes);

  const set = (patch: Partial<typeof v>) => {
    setV((x) => ({ ...x, ...patch }));
    setError("");
  };
  const setLines = (fn: (l: VideoLine[]) => VideoLine[]) => setV((x) => ({ ...x, lines: fn(x.lines) }));

  const putTake = async (lineId: string, take: Take) => {
    latest.current = { ...latest.current, [lineId]: take };
    setTakes(latest.current);
    await keep(`take:${lineId}`, take).catch(() => undefined);
  };

  // Bring back the sounds and own footage kept in this browser.
  useEffect(() => {
    if (!project) return;
    let live = true;
    void (async () => {
      const found = await Promise.all(project.lines.map(async (l) => [l.id, await find<Take>(`take:${l.id}`)] as const));
      const footage = await find<Blob>(`own:${project.id}`);
      if (!live) return;
      const old = Object.fromEntries(found.filter((f): f is readonly [string, Take] => !!f[1]));
      latest.current = { ...old, ...latest.current };
      setTakes(latest.current);
      if (footage) setOwn((o) => o ?? { blob: footage, isVideo: footage.type.startsWith("video/") });
    })().catch(() => undefined);
    return () => {
      live = false;
    };
    // Only when a script is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => cancel.current?.abort(), []);
  useEffect(() => () => {
    if (made) URL.revokeObjectURL(made.url);
  }, [made]);

  const spoken = v.lines.filter((l) => l.te.trim());
  /** AI sound made from other words, or with another voice, has to be made again. The person's own recording stays. */
  const isReady = (l: VideoLine, t = takes[l.id]) => !!t && (t.source === "own" || (t.text === l.te.trim() && t.voice === v.voice));
  const missing = spoken.filter((l) => !isReady(l));
  const look: Look = useMemo(() => ({ ...v, own, aiVoice: v.lines.some((l) => l.te.trim() && takes[l.id]?.source !== "own") }), [v, own, takes]);
  const changed = JSON.stringify(v) !== savedText;

  async function save(): Promise<string | null> {
    if (project && !changed) return project.id;
    const text = JSON.stringify(v);
    const res = await saveVideo({ ...v, id: project?.id });
    if (!res?.ok) throw new Error(res?.error || "Could not save.");
    setSavedText(text);
    if (own) await keep(`own:${res.id}`, own.blob).catch(() => undefined);
    if (!project) onSaved(res.id);
    return res.id;
  }

  /** Runs one job at a time and shows its error. */
  async function job(name: string, fn: () => Promise<void>) {
    setBusy(name);
    setError("");
    try {
      await fn();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError(message(e));
    } finally {
      setBusy("");
      setCanStop(false);
    }
  }

  async function voiceFor(l: VideoLine) {
    const text = l.te.trim();
    await putTake(l.id, { text, voice: v.voice, source: "ai", blob: await speak(text, v.voice) });
  }

  const makeVoices = () =>
    job("Making the voice", async () => {
      for (const [i, l] of missing.entries()) {
        setBusy(`Making the voice, line ${i + 1} of ${missing.length}`);
        await voiceFor(l);
      }
    });

  const make = () =>
    job("Getting ready", async () => {
      setMade(null);
      setPart(0);
      const stop = new AbortController();
      cancel.current = stop;
      setCanStop(true);
      const check = () => stop.signal.throwIfAborted();
      const id = await save();
      check();
      for (const [i, l] of missing.entries()) {
        setBusy(`Making the voice, line ${i + 1} of ${missing.length}`);
        await voiceFor(l);
        check();
      }
      setBusy("Preparing the sound");
      const sounds: Float32Array<ArrayBuffer>[] = [];
      for (const [i, l] of spoken.entries()) {
        sounds.push(await cleanSpeech(latest.current[l.id].blob).catch((e) => {
          throw new Error(`Line ${i + 1}: ${message(e)}`);
        }));
      }
      const talk: (Blob | null)[] = spoken.map(() => null);
      if (v.presenter === "studio") {
        const long = sounds.findIndex((s) => s.length / RATE > MAX_TALK_SECONDS);
        if (long >= 0) throw new Error(`Line ${long + 1} is longer than ${MAX_TALK_SECONDS} seconds. Split it into two lines for the studio man.`);
        const face = await studioFace();
        for (const [i, l] of spoken.entries()) {
          check();
          setBusy(`Moving his lips, line ${i + 1} of ${spoken.length}`);
          const take = latest.current[l.id].blob;
          const old = await find<TalkClip>(`talk:${l.id}`).catch(() => undefined);
          if (old && (await same(old.take, take))) talk[i] = old.blob;
          else {
            const clip = await moveLips(face, wav(sounds[i]), sounds[i].length / RATE);
            talk[i] = clip;
            await keep(`talk:${l.id}`, { take, blob: clip }).catch(() => undefined);
          }
        }
      }
      setBusy("Making the video");
      const label = { ...look, aiVoice: spoken.some((l) => latest.current[l.id].source === "ai") };
      const result = await makeVideo({ title: v.title || "Video", look: label, lines: spoken, sounds, talk, onProgress: setPart, signal: stop.signal });
      setMade({ ...result, url: URL.createObjectURL(result.blob) });
      if (id) await recordVideoExport(id, result.seconds, labelOf(label) || "Real footage and voice");
    });

  const name = `${fileSafe(v.title || "praja-vishwas-video")}.mp4`;
  const making = !!busy;
  const index = Math.min(at, v.lines.length);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <fieldset disabled={making} className="min-w-0 space-y-6">
        <Card
          title="1. What should be said"
          actions={
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setPasting((p) => !p)} className={small}>Paste a whole script</button>
              {!spoken.length && <button type="button" onClick={() => set({ title: v.title || "Example", lines: example() })} className={small}>Show me an example</button>}
            </div>
          }
        >
          <label className={labelCls}>
            Title <span className="font-normal text-muted">(only for you)</span>
            <input value={v.title} onChange={(e) => set({ title: e.target.value })} placeholder="For example: Why the mask?" className={field} />
          </label>
          {pasting && (
            <PasteScript
              onAdd={(lines) => {
                setLines((old) => [...old.filter((l) => l.te.trim()), ...lines]);
                setPasting(false);
              }}
            />
          )}
          <ol className="mt-4 space-y-4">
            {v.lines.map((l, i) => (
              <LineEditor
                key={l.id}
                n={i + 1}
                line={l}
                take={takes[l.id]}
                ready={isReady(l)}
                onFocus={() => setAt(i)}
                onChange={(patch) => setLines((all) => all.map((x) => (x.id === l.id ? { ...x, ...patch } : x)))}
                onVoice={() => job(`Making the voice, line ${i + 1}`, () => voiceFor(l))}
                onOwn={(blob) => job("Checking the recording", async () => {
                  await cleanSpeech(blob);
                  await putTake(l.id, { text: l.te.trim(), voice: "own", source: "own", blob });
                })}
                onMove={(d) => setLines((all) => {
                  const next = [...all];
                  const to = i + d;
                  if (to < 0 || to >= next.length) return all;
                  [next[i], next[to]] = [next[to], next[i]];
                  return next;
                })}
                onRemove={v.lines.length > 1 ? () => setLines((all) => all.filter((x) => x.id !== l.id)) : undefined}
              />
            ))}
          </ol>
          <button type="button" onClick={() => setLines((all) => [...all, line()])} className={`${btn} ${secondary} mt-4`}><Plus className="h-4 w-4" /> Add a line</button>
        </Card>

        <Card title="2. Voice">
          <label className={labelCls}>
            AI voice
            <select value={v.voice} onChange={(e) => set({ voice: e.target.value })} className={field}>
              {voices.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </label>
          <p className="mt-2 text-[13px] text-muted">
            The lines are sent to a free public voice service (Maya 2, on Hugging Face) to be read out. It gives each internet connection a small free amount a day.
            A line you record yourself or load from a file is not sent anywhere, unless the studio man speaks it.
          </p>
          <KeyField />
          <button type="button" disabled={!missing.length} onClick={makeVoices} className={`${btn} ${secondary} mt-3`}>
            <Wand2 className="h-4 w-4" /> {missing.length ? `Make the voice for ${missing.length} line${missing.length > 1 ? "s" : ""}` : spoken.length ? "All lines have a voice" : "Write a line first"}
          </button>
        </Card>

        <Card title="3. Picture">
          <div role="radiogroup" aria-label="Who speaks" className="grid gap-3 sm:grid-cols-3">
            {presenters.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={v.presenter === p.id}
                onClick={() => set({ presenter: p.id })}
                className={cx("flex items-center gap-3 rounded-lg border p-2.5 text-left", v.presenter === p.id ? "border-teal-700 bg-teal-50 ring-1 ring-teal-700" : "border-line hover:bg-teal-50/50")}
              >
                {p.img ? <img src={p.img} alt="" className="h-20 w-12 rounded object-cover" /> : <span className="grid h-20 w-12 place-items-center rounded bg-surface text-muted"><Upload className="h-5 w-5" /></span>}
                <span>
                  <span className="block text-sm font-semibold text-ink">{p.name}</span>
                  <span className="block text-xs text-muted">{p.note}</span>
                </span>
              </button>
            ))}
          </div>
          {v.presenter === "studio" && (
            <p className="mt-3 text-[13px] text-muted">
              His lips are moved by another free public service (LeapTalk, on Hugging Face), which gets the voice and his picture. Keep each line under {MAX_TALK_SECONDS} seconds. The preview shows him still; he speaks in the finished video.
            </p>
          )}
          {v.presenter === "own" && (
            <div className="mt-3 space-y-3">
              <label className={labelCls}>
                Picture or video clip
                <input
                  type="file"
                  accept="image/*,video/*"
                  className={field}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setOwn({ blob: f, isVideo: f.type.startsWith("video/") });
                    if (project) void keep(`own:${project.id}`, f).catch(() => undefined);
                  }}
                />
              </label>
              <label className="flex items-start gap-2 text-sm text-ink">
                <input type="checkbox" checked={!!v.realFootage} onChange={(e) => set({ realFootage: e.target.checked })} className="mt-0.5 h-4 w-4 accent-teal-800" />
                This is a real photo or video, not made by AI
              </label>
              <p className="text-[13px] text-muted">The sound of your clip is not used. A clip shorter than the script starts again from the beginning.</p>
            </div>
          )}
          <label className={`${labelCls} mt-4`}>
            Shape
            <select value={v.format} onChange={(e) => set({ format: e.target.value as VideoSettings["format"] })} className={field}>
              <option value="vertical">Vertical: Reels, Shorts, WhatsApp Status</option>
              <option value="square">Square: X, WhatsApp chats</option>
            </select>
          </label>
          <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={v.endCard} onChange={(e) => set({ endCard: e.target.checked })} className="h-4 w-4 accent-teal-800" /> Finish with the logo card
          </label>
          {v.endCard && (
            <div className="mt-2 grid gap-3 sm:grid-cols-3" onFocus={() => setAt(v.lines.length)}>
              <label className={labelCls}>Name<input value={v.endTitle} onChange={(e) => set({ endTitle: e.target.value })} className={field} /></label>
              <label className={labelCls}>Line under it<input value={v.endText} onChange={(e) => set({ endText: e.target.value })} className={field} /></label>
              <label className={labelCls}>Call to action<input value={v.endAction} onChange={(e) => set({ endAction: e.target.value })} className={field} /></label>
            </div>
          )}
          <label className={`${labelCls} mt-4`}>
            Made by <span className="font-normal text-muted">(written inside the file, not on the picture)</span>
            <input value={v.madeBy} onChange={(e) => set({ madeBy: e.target.value })} className={field} />
          </label>
        </Card>
      </fieldset>

      <div className="space-y-6 xl:sticky xl:top-20">
        <Card title={made ? "Your video" : "Preview"} actions={made ? <button type="button" onClick={() => setMade(null)} className={small}>Back to preview</button> : <span className="text-xs text-muted">{index < v.lines.length ? `Line ${index + 1}` : "Logo card"}</span>} bodyClassName="bg-surface">
          {made ? (
            <video src={made.url} controls playsInline className="mx-auto max-h-[60vh] rounded-md bg-black" />
          ) : (
            <PreviewCanvas look={look} line={index < v.lines.length ? v.lines[index] : "end"} shot={index} paused={making} />
          )}
        </Card>
        <Card>
          <div aria-live="polite">
            {making ? (
              <>
                <p className="text-sm font-semibold text-ink">{busy}{busy === "Making the video" ? ` ${Math.round(part * 100)}%` : "…"}</p>
                <progress max={1} value={busy === "Making the video" ? part : undefined} className="mt-2 h-2 w-full accent-teal-800" />
                <p className="mt-2 text-[13px] text-muted">Keep this page open until it is finished.</p>
              </>
            ) : (
              error && <p className="mb-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>
            )}
            {made && !made.shareable && (
              <p className="mb-3 rounded-md bg-gold-50 p-3 text-sm text-ink">This browser could not make the usual MP4 kind, so Instagram may refuse the file. Make it again in Chrome or Edge on a computer.</p>
            )}
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            {making ? (
              canStop && <button type="button" onClick={() => { cancel.current?.abort(); setCanStop(false); }} className={`${btn} ${secondary}`}>Cancel</button>
            ) : (
              <>
                {made && <button type="button" onClick={() => download(made.blob, name)} className={`${btn} ${primary}`}><Download className="h-4 w-4" /> Download ({Math.max(1, Math.round(made.blob.size / 1e6))} MB)</button>}
                <button type="button" disabled={!spoken.length || (v.presenter === "own" && !own)} onClick={make} className={`${btn} ${made ? secondary : primary}`}><Clapperboard className="h-4 w-4" /> {made ? "Make again" : "Make the video"}</button>
                <button type="button" disabled={!spoken.length || (!!project && !changed)} onClick={() => job("Saving", async () => void (await save()))} className={`${btn} ${secondary}`}><Save className="h-4 w-4" /> {project && !changed ? "Saved" : "Save"}</button>
              </>
            )}
          </div>
          <p className="mt-3 text-[13px] text-muted">
            A band saying the video is AI-generated covers the top 10% of the picture, as the Election Commission asks of parties. Listen to the whole video before you post it.
          </p>
        </Card>
      </div>
    </div>
  );
}

async function same(a: Blob, b: Blob) {
  if (a.size !== b.size) return false;
  const [x, y] = await Promise.all([a, b].map(async (z) => new Uint8Array(await z.arrayBuffer())));
  return x.every((n, i) => n === y[i]);
}

function KeyField() {
  const [key, setKey] = useState(savedKey);
  return (
    <details className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm">
      <summary className="cursor-pointer font-semibold text-ink">{key ? "Your free Hugging Face key is in use" : "Get more free time a day"}</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-muted">
        <li>Make a free account at <a href="https://huggingface.co/join" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">huggingface.co</a>.</li>
        <li>Open <a href="https://huggingface.co/settings/tokens/new?tokenType=fineGrained" target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-700 underline">new token</a>, choose &ldquo;Fine-grained&rdquo;, tick no permissions, and create it.</li>
        <li>Paste it here. It stays in this browser and is sent only to the two free services, so never use a key that has permissions.</li>
      </ol>
      <input
        type="password"
        autoComplete="off"
        aria-label="Hugging Face key"
        placeholder="hf_…"
        value={key}
        onChange={(e) => {
          const k = e.target.value.trim();
          setKey(k);
          saveKey(k);
        }}
        className={field}
      />
    </details>
  );
}

function PasteScript({ onAdd }: { onAdd: (l: VideoLine[]) => void }) {
  const [text, setText] = useState("");
  const lines = text.split("\n").map((t) => t.trim()).filter(Boolean);
  return (
    <div className="mt-4 rounded-lg border border-line bg-surface p-3">
      <label className={labelCls}>
        Telugu script <span className="font-normal text-muted">(each new line becomes one spoken line)</span>
        <textarea rows={6} lang="te" value={text} onChange={(e) => setText(e.target.value)} className={field} />
      </label>
      <button type="button" disabled={!lines.length} onClick={() => onAdd(lines.map((t) => line(t)))} className={`${btn} ${primary} mt-2`}>Add {lines.length || ""} line{lines.length === 1 ? "" : "s"}</button>
    </div>
  );
}

function LineEditor({ n, line: l, take, ready, onFocus, onChange, onVoice, onOwn, onMove, onRemove }: {
  n: number;
  line: VideoLine;
  take?: Take;
  ready: boolean;
  onFocus: () => void;
  onChange: (patch: Partial<VideoLine>) => void;
  onVoice: () => void;
  onOwn: (b: Blob) => void;
  onMove: (d: -1 | 1) => void;
  onRemove?: () => void;
}) {
  const sound = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => sound.current?.pause(), []);
  const play = () => {
    if (!take) return;
    sound.current?.pause();
    const url = URL.createObjectURL(take.blob);
    const a = new Audio(url);
    a.onended = a.onpause = () => URL.revokeObjectURL(url);
    sound.current = a;
    void a.play();
  };
  return (
    <li className="rounded-lg border border-line p-3" onFocus={onFocus}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">Line {n}</span>
        <span className="flex gap-1">
          <button type="button" onClick={() => onMove(-1)} className={small} aria-label={`Move line ${n} up`}><ArrowUp className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => onMove(1)} className={small} aria-label={`Move line ${n} down`}><ArrowDown className="h-3.5 w-3.5" /></button>
          {onRemove && <button type="button" onClick={onRemove} className={small} aria-label={`Remove line ${n}`}><X className="h-3.5 w-3.5" /></button>}
        </span>
      </div>
      <textarea rows={2} lang="te" maxLength={600} value={l.te} onChange={(e) => onChange({ te: e.target.value })} aria-label={`Line ${n} in Telugu`} placeholder="తెలుగులో రాయండి" className={`${field} text-base`} />
      <input value={l.en} maxLength={600} onChange={(e) => onChange({ en: e.target.value })} aria-label={`Line ${n}, English caption`} placeholder="English caption (optional)" className={field} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={!l.te.trim()} onClick={onVoice} className={small}><Wand2 className="h-3.5 w-3.5" /> {take?.source === "ai" && ready ? "Try another take" : "Make AI voice"}</button>
        <Recorder onDone={onOwn} n={n} />
        <label className={cx(small, "cursor-pointer focus-within:ring-2 focus-within:ring-teal-600")}>
          <Upload className="h-3.5 w-3.5" /> Audio file
          <input
            type="file"
            accept="audio/*"
            className="sr-only"
            aria-label={`Audio file for line ${n}`}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onOwn(f);
              e.target.value = "";
            }}
          />
        </label>
        {take && <button type="button" onClick={play} className={small}><Play className="h-3.5 w-3.5" /> Listen</button>}
        <span className={cx("text-xs", ready ? "text-teal-800" : "text-muted")}>
          {ready ? (take?.source === "own" ? "Own recording ready" : "Voice ready") : take ? "Words or voice changed: make it again" : "No voice yet"}
        </span>
      </div>
    </li>
  );
}

function Recorder({ onDone, n }: { onDone: (b: Blob) => void; n: number }) {
  const rec = useRef<MediaRecorder | null>(null);
  const [state, setState] = useState<"idle" | "on" | "blocked">("idle");
  useEffect(() => () => {
    const r = rec.current;
    if (!r) return;
    // Leaving the page: let go of the microphone and drop the recording.
    r.onstop = null;
    r.stream.getTracks().forEach((t) => t.stop());
  }, []);
  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const data: Blob[] = [];
      r.ondataavailable = (e) => data.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setState("idle");
        onDone(new Blob(data, { type: r.mimeType }));
      };
      rec.current = r;
      r.start();
      setState("on");
    } catch {
      setState("blocked");
    }
  }
  if (state === "on") return <button type="button" onClick={() => rec.current?.stop()} className={`${btn} min-h-8 bg-red-700 px-2.5 py-1 text-xs text-white hover:bg-red-800`}><Square className="h-3.5 w-3.5" /> Stop recording</button>;
  return (
    <>
      <button type="button" onClick={start} aria-label={`Record line ${n}`} className={small}><Mic className="h-3.5 w-3.5" /> Record</button>
      {state === "blocked" && <span className="text-xs text-red-700">The microphone is blocked or missing.</span>}
    </>
  );
}

function PreviewCanvas({ look, line: l, shot, paused }: { look: Look; line: VideoLine | "end"; shot: number; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const te = l === "end" ? "" : l.te;
  const en = l === "end" ? "" : l.en;
  const end = l === "end";
  useEffect(() => {
    if (paused) return;
    let live = true;
    const t = setTimeout(() => {
      if (!ref.current) return;
      preview(ref.current, look, end ? "end" : { te, en }, shot, () => live)
        .then(() => live && setError(""))
        .catch((e) => live && setError(message(e)));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [look, te, en, end, shot, paused]);
  return (
    <>
      <canvas ref={ref} width={1080} height={look.format === "vertical" ? 1920 : 1080} aria-label="Preview of the video" className="mx-auto block h-auto max-h-[60vh] w-auto max-w-full rounded-md shadow-[0_6px_20px_rgba(5,43,45,0.18)]" />
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </>
  );
}
