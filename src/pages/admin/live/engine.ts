import { ensureFonts, loadImage } from "../docs/canvas";
import { drawScene, type Picture } from "./draw";
import { findFile } from "./store";
import { hasSound, levelOf, type Scene, type Show, type Source } from "./types";

/*
 * Makes the live picture and the live sound in the browser: opens cameras, screens and files, draws the scenes
 * 30 times a second, and mixes the sound. The page (LiveManager.tsx) tells it what to show; send.ts and record.ts use its output.
 */

export const FPS = 30;
const OUT = { w: 1280, h: 720 };

// Chrome and Edge can make a video track from frames, which goes on while the page is behind another tab.
interface Generator extends MediaStreamTrack { writable: WritableStream<VideoFrame> }
declare const MediaStreamTrackGenerator: { new (o: { kind: "video" }): Generator } | undefined;
declare const MediaStreamTrackProcessor: { new (o: { track: MediaStreamTrack; maxBufferSize?: number }): { readable: ReadableStream<VideoFrame> } } | undefined;
export const worksBehindTabs = typeof MediaStreamTrackGenerator !== "undefined" && typeof MediaStreamTrackProcessor !== "undefined";

export type Status = "off" | "starting" | "on" | "error";
interface Feed {
  status: Status;
  error?: string;
  stream?: MediaStream;
  video?: HTMLVideoElement;
  frame?: VideoFrame;
  image?: HTMLImageElement;
}
interface Channel { input: AudioNode; gate: GainNode; gain: GainNode; hear: GainNode; meter: AnalyserNode }

const why = (e: unknown) => {
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError") return "The browser was not allowed to use it. Allow it with the icon beside the page address, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "It is not connected to this computer.";
  if (name === "NotReadableError") return "Another app is using it. Close that app, then try again.";
  return "It could not be opened.";
};

/** A timer in a worker is not slowed down when the page is behind another tab. */
function ticker(ms: number, fn: () => void) {
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: "text/javascript" }));
  const w = new Worker(url);
  w.onmessage = fn;
  return () => {
    w.terminate();
    URL.revokeObjectURL(url);
  };
}

export class Engine {
  private feeds = new Map<string, Feed>();
  private channels = new Map<string, Channel>();
  private show: Show = { scenes: [], mics: [], levels: {} };
  private preview: Scene | null = null;
  private live: Scene | null = null;
  private before: Scene | null = null;
  private fadeFrom = 0;
  private fadeMs = 0;
  private out = Engine.canvas();
  private next = Engine.canvas();
  private screens = new Map<string, HTMLCanvasElement>();
  private stopTicker?: () => void;
  private generator?: Generator;
  private writer?: WritableStreamDefaultWriter<VideoFrame>;
  private track?: MediaStreamTrack;
  private audio?: { ctx: AudioContext; master: GainNode; meter: AnalyserNode; out: MediaStreamAudioDestinationNode };
  private listeners = new Set<() => void>();
  private version = 0;

  private static canvas() {
    const c = document.createElement("canvas");
    c.width = OUT.w;
    c.height = OUT.h;
    return c.getContext("2d", { alpha: false })!;
  }

  /* ---------- for React ---------- */
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  snapshot = () => this.version;
  private changed() {
    this.version++;
    this.listeners.forEach((f) => f());
  }

  start() {
    void ensureFonts();
    this.stopTicker = ticker(1000 / FPS, () => this.tick());
  }
  stop() {
    this.stopTicker?.();
    for (const id of [...this.feeds.keys()]) this.close(id);
    for (const id of [...this.channels.keys()]) this.dropChannel(id);
    void this.writer?.close().catch(() => {});
    this.track?.stop();
    void this.audio?.ctx.close();
    this.track = this.generator = this.writer = this.audio = undefined;
    this.live = this.before = this.preview = null;
    this.screens.clear();
  }

  /* ---------- pictures ---------- */
  statusOf(media: string): Pick<Feed, "status" | "error"> {
    return this.feeds.get(media) ?? { status: "off" };
  }

  /** Loads the files of the scenes and forgets what no scene uses. Cameras, microphones and screens wait for a click. */
  setShow(show: Show, preview: Scene | null) {
    this.show = show;
    this.preview = preview;
    const all = [...show.scenes, ...(this.live ? [this.live] : [])].flatMap((s) => s.sources);
    const used = new Set<string>(show.mics.map((m) => m.id));
    for (const s of all) {
      if (!("media" in s)) continue;
      const keys = s.kind === "slides" ? s.pages : [s.media];
      keys.forEach((k) => used.add(k));
      if (s.kind === "image" || s.kind === "slides") keys.forEach((k) => void this.openImage(k, s.kind === "image" ? s.url : undefined));
      if (s.kind === "video") void this.openVideo(s.media);
    }
    for (const id of [...this.feeds.keys()]) if (!used.has(id)) this.close(id);
    for (const s of all) if (s.kind === "video") {
      const v = this.feeds.get(s.media)?.video;
      if (v) v.loop = !!s.loop;
    }
    this.setLevels();
  }

  private async openImage(key: string, url?: string) {
    if (this.feeds.has(key)) return;
    const f: Feed = { status: "starting" };
    this.feeds.set(key, f);
    try {
      if (url) f.image = await loadImage(url);
      else {
        const file = await findFile(key);
        if (!file) throw new Error("missing");
        const src = URL.createObjectURL(file);
        const img = new Image();
        img.src = src;
        await img.decode().finally(() => URL.revokeObjectURL(src));
        f.image = img;
      }
      f.status = "on";
    } catch {
      Object.assign(f, { status: "error", error: "This file could not be opened. Add it again." });
    }
    this.changed();
  }

  private async openVideo(key: string) {
    if (this.feeds.has(key)) return;
    const f: Feed = { status: "starting" };
    this.feeds.set(key, f);
    const file = await findFile(key).catch(() => undefined);
    if (this.feeds.get(key) !== f) return;
    const fail = () => {
      Object.assign(f, { status: "error", error: "This video could not be opened. MP4 works best." });
      this.changed();
    };
    if (!file) return fail();
    const v = document.createElement("video");
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => {
      f.status = "on";
      this.changed();
    };
    v.onerror = () => v.src && fail();
    v.onplay = v.onpause = v.onended = () => this.changed();
    v.src = URL.createObjectURL(file);
    f.video = v;
    this.addChannel(key, (ctx) => ctx.createMediaElementSource(v));
  }

  /** Opens a camera. Call it from a click. */
  async openCamera(media: string, deviceId: string) {
    await this.openStream(media, () =>
      navigator.mediaDevices.getUserMedia({ video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: FPS } } }),
    );
  }
  /** Asks which screen, window or tab to share. Call it from a click. */
  async openScreen(media: string) {
    const options: DisplayMediaStreamOptions & { controller?: unknown; systemAudio?: string } = { video: { frameRate: FPS }, audio: true, systemAudio: "include" };
    const Controller = (window as { CaptureController?: new () => { setFocusBehavior(b: string): void } }).CaptureController;
    const controller = Controller && new Controller();
    if (controller) options.controller = controller;
    await this.openStream(media, async () => {
      const s = await navigator.mediaDevices.getDisplayMedia(options);
      try {
        controller?.setFocusBehavior("no-focus-change"); // stay on this page; only possible for tabs and windows
      } catch { /* a whole screen was chosen */ }
      return s;
    });
  }
  async openMic(id: string, deviceId: string) {
    await this.openStream(id, () => navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: true, noiseSuppression: true } }));
  }

  private async openStream(id: string, ask: () => Promise<MediaStream>) {
    if (this.feeds.get(id)?.status === "starting") return;
    this.close(id);
    const f: Feed = { status: "starting" };
    this.feeds.set(id, f);
    this.changed();
    try {
      const stream = await ask();
      if (this.feeds.get(id) !== f) return stream.getTracks().forEach((t) => t.stop());
      f.stream = stream;
      const picture = stream.getVideoTracks()[0];
      (picture ?? stream.getAudioTracks()[0]).onended = () => {
        this.close(id);
        this.changed();
      };
      if (picture) this.watch(f, picture);
      if (stream.getAudioTracks().length) this.addChannel(id, (ctx) => ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks())));
      f.status = "on";
    } catch (e) {
      Object.assign(f, { status: "error", error: why(e) });
    }
    this.changed();
  }

  /** Keeps the newest frame of a camera or screen. */
  private watch(f: Feed, track: MediaStreamTrack) {
    if (typeof MediaStreamTrackProcessor === "undefined") {
      f.video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, srcObject: new MediaStream([track]) });
      void f.video.play().catch(() => {});
      return;
    }
    const reader = new MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable.getReader();
    void (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        if (f.status === "off") return value.close();
        f.frame?.close();
        f.frame = value;
      }
    })().catch(() => {});
  }

  close(id: string) {
    const f = this.feeds.get(id);
    if (!f) return;
    this.feeds.delete(id);
    f.status = "off";
    this.dropChannel(id);
    f.stream?.getTracks().forEach((t) => t.stop());
    f.frame?.close();
    f.frame = undefined;
    if (f.video) {
      f.video.pause();
      if (f.video.src) URL.revokeObjectURL(f.video.src);
      f.video.removeAttribute("src");
      f.video.srcObject = null;
    }
  }
  turnOff(id: string) {
    this.close(id);
    this.changed();
  }

  videoOf(media: string) {
    return this.feeds.get(media)?.video;
  }

  rewind(media: string) {
    const v = this.videoOf(media);
    if (v) v.currentTime = 0;
  }

  private pictureOf = (s: Source): Picture | null => {
    if (!("media" in s)) return null;
    const f = this.feeds.get(s.kind === "slides" ? s.pages[s.at] : s.media);
    if (!f) return null;
    if (f.frame) return { image: f.frame, w: f.frame.displayWidth, h: f.frame.displayHeight };
    if (f.image) return { image: f.image, w: f.image.naturalWidth, h: f.image.naturalHeight };
    if (f.video && f.video.readyState >= 2) return { image: f.video, w: f.video.videoWidth, h: f.video.videoHeight };
    return null;
  };

  /* ---------- the live picture ---------- */
  /** Changes the live picture. With `fadeMs` the old one melts into the new one. */
  take(scene: Scene, fadeMs: number) {
    this.wake();
    const media = (s: Scene | null) => new Set(s?.sources.filter((x) => x.kind === "video" && !x.hidden).map((x) => (x as { media: string }).media));
    const [old, now] = [media(this.live), media(scene)];
    this.before = this.live;
    this.live = scene;
    this.fadeMs = fadeMs;
    this.fadeFrom = performance.now();
    // A video starts when it comes on, and stops when it goes.
    for (const id of now) if (!old.has(id)) {
      const v = this.videoOf(id);
      if (v) {
        v.currentTime = 0;
        void v.play().catch(() => {});
      }
    }
    for (const id of old) if (!now.has(id)) this.videoOf(id)?.pause();
    this.setLevels();
  }
  /** The live scene with a small change, such as another slide or a name strip that comes on. */
  adjust(scene: Scene) {
    const before = this.before;
    const [from, ms] = [this.fadeFrom, this.fadeMs];
    this.take(scene, 0);
    [this.before, this.fadeFrom, this.fadeMs] = [before, from, ms];
  }

  /** A canvas on the page or in the output window that shows the preview or the live picture. */
  attach(name: string, canvas: HTMLCanvasElement | null) {
    if (canvas) this.screens.set(name, canvas);
    else this.screens.delete(name);
  }

  private tick() {
    const g = this.out;
    const done = this.fadeMs ? Math.min(1, (performance.now() - this.fadeFrom) / this.fadeMs) : 1;
    if (done < 1) {
      drawScene(g, this.before, this.pictureOf);
      drawScene(this.next, this.live, this.pictureOf);
      g.globalAlpha = done;
      g.drawImage(this.next.canvas, 0, 0);
      g.globalAlpha = 1;
    } else {
      this.before = null;
      drawScene(g, this.live, this.pictureOf);
    }
    for (const [name, c] of this.screens) {
      const s = c.getContext("2d", { alpha: false });
      if (!s) continue;
      if (name === "preview") drawScene(s, this.preview, this.pictureOf, true);
      else s.drawImage(g.canvas, 0, 0, c.width, c.height);
    }
    if (this.writer && (this.writer.desiredSize ?? 0) > 0)
      void this.writer.write(new VideoFrame(g.canvas, { timestamp: Math.round(performance.now() * 1000), duration: Math.round(1e6 / FPS) })).catch(() => {});
  }

  /** The live picture and sound as a stream of its own, for sending or recording. Stop its tracks when done. */
  output(): MediaStream {
    if (!this.track) {
      if (typeof MediaStreamTrackGenerator !== "undefined") {
        this.generator = new MediaStreamTrackGenerator({ kind: "video" });
        this.writer = this.generator.writable.getWriter();
        this.track = this.generator;
      } else this.track = this.out.canvas.captureStream(FPS).getVideoTracks()[0];
    }
    return new MediaStream([this.track.clone(), this.sound().out.stream.getAudioTracks()[0].clone()]);
  }

  /* ---------- sound ---------- */
  private sound() {
    if (!this.audio) {
      const ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
      const master = ctx.createGain();
      const limit = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.003, release: 0.1 });
      const meter = new AnalyserNode(ctx, { fftSize: 1024 });
      const out = ctx.createMediaStreamDestination();
      master.connect(limit).connect(meter).connect(out);
      this.audio = { ctx, master, meter, out };
    }
    return this.audio;
  }
  /** Browsers keep sound off until somebody clicks. */
  wake() {
    const { ctx } = this.sound();
    if (ctx.state !== "running") void ctx.resume();
  }

  private addChannel(id: string, input: (ctx: AudioContext) => AudioNode) {
    this.dropChannel(id);
    const { ctx, master } = this.sound();
    const c: Channel = { input: input(ctx), gate: new GainNode(ctx, { gain: 0 }), gain: ctx.createGain(), hear: new GainNode(ctx, { gain: 0 }), meter: new AnalyserNode(ctx, { fftSize: 1024 }) };
    c.input.connect(c.gain).connect(c.gate).connect(master);
    c.gain.connect(c.meter);
    c.gate.connect(c.hear).connect(ctx.destination);
    this.channels.set(id, c);
    this.setLevels();
  }
  private dropChannel(id: string) {
    const c = this.channels.get(id);
    if (!c) return;
    for (const n of [c.input, c.gate, c.gain, c.hear, c.meter]) n.disconnect();
    this.channels.delete(id);
  }
  /** Microphones are always live unless muted. The sound of a video or screen is live only while it is in the live picture. */
  private setLevels() {
    if (!this.audio) return;
    const t = this.audio.ctx.currentTime;
    const showing = new Set(this.live?.sources.filter((s) => hasSound(s) && !s.hidden).map((s) => (s as { media: string }).media));
    const mics = new Set(this.show.mics.map((m) => m.id));
    for (const [id, c] of this.channels) {
      const l = levelOf(this.show, id);
      c.gain.gain.setTargetAtTime(l.muted ? 0 : l.gain, t, 0.02);
      c.gate.gain.setTargetAtTime(mics.has(id) || showing.has(id) ? 1 : 0, t, 0.05);
      c.hear.gain.setTargetAtTime(l.hear ? 1 : 0, t, 0.02);
    }
  }
  hasChannel(id: string) {
    return this.channels.has(id);
  }
  /** How loud a channel, or the whole live sound, is now: 0 to 1, where 1 is the loudest possible. */
  loudness(id: string | "all") {
    const meter = id === "all" ? this.audio?.meter : this.channels.get(id)?.meter;
    if (!meter) return 0;
    const x = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(x);
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    return peak < 0.001 ? 0 : Math.min(1, 1 + (20 * Math.log10(peak)) / 60); // -60 dB to 0 dB
  }
}
