import { factText, type Media } from "@/content/factcheck";
import { GOLD, brush, day, draftMark, ensureHeadFont, paint, text, type FactCard } from "./factBrush";
import { cardSizes, type CardShape } from "./factCard";
import { colors as c, ensureFonts, loadImage, roundRect } from "./canvas";
import type { Lang } from "./letter-lang";

/*
 * Pictures and videos of a release that show the original: the real clipping, photo, video or audio in a frame, with the
 * result across its edge and the truth beside it. The frame takes the shape of the original, which is never cropped,
 * because cutting it could change what it says.
 */

/** What the frame holds: a picture (also one frame of a video), or a sound with its loudness from start to end (0 to 1). */
export type Showing = { kind: "image" | "video"; w: number; h: number } | { kind: "audio"; peaks: number[]; seconds: number };
export type Box = { x: number; y: number; w: number; h: number };

export const rad = (deg: number) => (deg * Math.PI) / 180;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The frame: paper for a clipping, a white print for a photo, a phone for a message, a screen for video and sound. */
export type Frame = "paper" | "print" | "phone" | "screen";
export const frameOf = (media: Media, kind: Showing["kind"]): Frame => (kind !== "image" ? "screen" : media === "news" ? "paper" : media === "message" ? "phone" : media === "video" ? "screen" : "print");
export const frames: Record<Frame, { edge: number; round: number; turn: number }> = {
  paper: { edge: 26, round: 0, turn: -1 },
  print: { edge: 24, round: 0, turn: 1 },
  phone: { edge: 18, round: 30, turn: 0 },
  screen: { edge: 16, round: 14, turn: 0 },
};

/** A shallow original, such as one headline, would lose a line under the plate, so there the plate hangs lower. */
const plateDrop = (h: number) => (h < 420 ? 74 : 38);

/** Where the frame and the words go. Tall originals stand beside the words; wide ones lie above them. */
function layout(shape: CardShape, aspect: number, edge: number, foot: number) {
  const { w: W, h: H } = cardSizes[shape];
  const M = shape === "wide" ? 64 : 56;
  const top = { post: 196, story: 330, wide: 194 }[shape];
  const bottom = { post: H - 48, story: H - 260, wide: H - 58 }[shape] - foot;
  const beside = shape === "wide" || aspect < 0.8;
  const room = beside ? { w: { post: 540, story: 590, wide: 900 }[shape], h: bottom - top - 104 } : { w: W - M * 2, h: shape === "story" ? 800 : 585 };
  const k = Math.min((room.w - edge * 2) / aspect, room.h - edge * 2);
  const w = k * aspect + edge * 2;
  const h = k + edge * 2;
  if (beside) {
    // The plate with the result needs some width even when the original is a narrow one.
    const col = Math.max(w, 440);
    const x = M + (col - w) / 2;
    const tx = M + col + 60;
    return { W, H, M, beside, bottom, frame: { x, y: top + (room.h - h) / 2, w, h }, words: { x: tx, y: top, w: W - M - tx, h: bottom - (W - M - tx < 560 ? 92 : 60) - top } };
  }
  // A shallow original moves down a little, so that the empty room is shared.
  const y = top + Math.min(shape === "story" ? 160 : 60, (room.h - h) / 3);
  const ty = y + h + 122 + plateDrop(h);
  return { W, H, M, beside, bottom, frame: { x: (W - w) / 2, y, w, h }, words: { x: M, y: ty, w: W - M * 2, h: bottom - 54 - ty } };
}

/** A sheet with a torn edge, the same on every drawing. */
function tornPath(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const rough = (i: number, side: number) => Math.sin(i * 1.7 + side * 9) * 3.2 + Math.sin(i * 0.61 + side * 4) * 4.5 + Math.sin(i * 4.3 + side) * 1.8;
  const step = 11;
  ctx.beginPath();
  for (let x = 0, i = 0; x <= w; x += step, i++) ctx.lineTo(x, rough(i, 1));
  for (let y = 0, i = 0; y <= h; y += step, i++) ctx.lineTo(w + rough(i, 2), y);
  for (let x = w, i = 0; x >= 0; x -= step, i++) ctx.lineTo(x, h + rough(i, 3));
  for (let y = h, i = 0; y >= 0; y -= step, i++) ctx.lineTo(rough(i, 4), y);
  ctx.closePath();
}

export function drawFrame(ctx: CanvasRenderingContext2D, kind: Frame, w: number, h: number) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 46;
  ctx.shadowOffsetX = 10;
  ctx.shadowOffsetY = 24;
  const g = ctx.createLinearGradient(0, 0, w, h);
  if (kind === "paper" || kind === "print") {
    g.addColorStop(0, kind === "paper" ? "#f3e8cd" : "#ffffff");
    g.addColorStop(1, kind === "paper" ? "#dccba3" : "#e6e8e6");
    ctx.fillStyle = g;
    if (kind === "paper") tornPath(ctx, w, h);
    else roundRect(ctx, 0, 0, w, h, 4);
    ctx.fill();
  } else {
    // A thin metal rim round black glass.
    const r = kind === "phone" ? 48 : 30;
    g.addColorStop(0, "#d9e2e4");
    g.addColorStop(0.35, "#6c7a7d");
    g.addColorStop(0.6, "#b9c4c6");
    g.addColorStop(1, "#3f4b4e");
    ctx.fillStyle = g;
    roundRect(ctx, -4, -4, w + 8, h + 8, r + 4);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#07090a";
    roundRect(ctx, 0, 0, w, h, r);
    ctx.fill();
  }
  ctx.restore();
}

/** See-through sticky tape over the corner of a clipping. */
export function tape(ctx: CanvasRenderingContext2D, x: number, y: number, deg: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rad(deg));
  ctx.shadowColor = "rgba(0,0,0,.25)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  const g = ctx.createLinearGradient(0, -22, 0, 22);
  g.addColorStop(0, "rgba(255,226,140,.78)");
  g.addColorStop(0.5, "rgba(250,205,96,.66)");
  g.addColorStop(1, "rgba(255,226,140,.78)");
  ctx.fillStyle = g;
  ctx.fillRect(-72, -21, 144, 42);
  ctx.restore();
}

/** The sound as bars, with the part already played in gold. */
export function drawSound(ctx: CanvasRenderingContext2D, b: Box, s: Extract<Showing, { kind: "audio" }>, time: number) {
  const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h * 0.4, 10, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.62);
  g.addColorStop(0, "#0f5f64");
  g.addColorStop(0.6, "#073338");
  g.addColorStop(1, "#031b1e");
  ctx.fillStyle = g;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  // In a small frame everything gets smaller together.
  const z = Math.min(1, b.w / 620);
  const pad = 52 * z;
  const n = Math.max(18, Math.floor((b.w - pad * 2) / Math.max(9, 15 * z)));
  const step = (b.w - pad * 2) / n;
  const mid = b.y + b.h * 0.44;
  const done = s.seconds ? time / s.seconds : 0;
  for (let i = 0; i < n; i++) {
    // The loudest moment in this bar's share of the sound.
    const from = Math.floor((i / n) * s.peaks.length);
    const to = Math.max(from + 1, Math.floor(((i + 1) / n) * s.peaks.length));
    const v = Math.max(0.04, ...s.peaks.slice(from, to));
    const bh = v * b.h * 0.52;
    ctx.fillStyle = (i + 0.5) / n <= done ? GOLD : "rgba(255,255,255,.62)";
    roundRect(ctx, b.x + pad + i * step + step * 0.2, mid - bh / 2, step * 0.6, bh, step * 0.3);
    ctx.fill();
  }
  const px = b.x + pad + (b.w - pad * 2) * Math.min(1, done);
  ctx.fillStyle = "#fff";
  ctx.fillRect(px - 2 * z, mid - b.h * 0.3, 4 * z, b.h * 0.6);
  ctx.beginPath();
  ctx.arc(px, mid - b.h * 0.3, 9 * z, 0, Math.PI * 2);
  ctx.fill();
  const y = b.y + b.h - Math.min(72 * z, b.h * 0.14);
  text(ctx, clock(time), b.x + pad, y, 30 * z, GOLD, { weight: 700 });
  text(ctx, clock(s.seconds), b.x + b.w - pad, y, 30 * z, "rgba(255,255,255,.8)", { weight: 600, align: "right" });
}

/**
 * Gets a release ready to draw. `paint` can then be called for every frame of a video: only the original changes,
 * so everything under and over it is drawn once.
 */
export async function evidence(f: FactCard, lang: Lang, shape: CardShape, showing: Showing, draft = false) {
  await Promise.all([ensureFonts(), ensureHeadFont()]);
  const dark = f.media === "video" || f.media === "audio" || f.media === "press";
  const prop = { news: "magnifier", message: "magnifier", video: "magnifier", audio: "phones", press: "mics", photo: "camera" }[f.media];
  const [mark, desk, thing, clip] = await Promise.all(["/brand/mark.png", `/factcheck/desk-${dark ? "teal" : "wood"}-${shape}.webp`, `/factcheck/${prop}.webp`, "/factcheck/clip.webp"].map(loadImage));
  const t = factText[lang];
  const te = lang === "te";
  const counter = f.kind === "counter";
  const kind = frameOf(f.media, showing.kind);
  const { edge, round, turn } = frames[kind];
  const aspect = showing.kind === "audio" ? { post: 1.9, story: 1.6, wide: 1.45 }[shape] : showing.w / showing.h;
  const L = layout(shape, aspect, edge, counter ? 112 : 0);
  const { W, H, M, frame, words } = L;
  const inside: Box = { x: edge, y: edge, w: frame.w - edge * 2, h: frame.h - edge * 2 };
  const layer = () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
    return { canvas, ctx: canvas.getContext("2d")! };
  };
  /** Draws in the frame's own place and turn. */
  const onFrame = (ctx: CanvasRenderingContext2D, work: () => void) => {
    ctx.save();
    ctx.translate(frame.x + frame.w / 2, frame.y + frame.h / 2);
    ctx.rotate(rad(turn));
    ctx.translate(-frame.w / 2, -frame.h / 2);
    work();
    ctx.restore();
  };
  /** A thing on the desk, by its middle. */
  const place = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number, deg = 0) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rad(deg));
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  };
  const right = frame.x + frame.w;
  const low = frame.y + frame.h;

  /* Under the original: the desk, darker where words stand, and the frame. */
  const under = layer();
  {
    const { ctx } = under;
    ctx.drawImage(desk, 0, 0, W, H);
    const shade = (x0: number, y0: number, x1: number, y1: number, stops: [number, number][]) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      for (const [at, alpha] of stops) g.addColorStop(Math.min(1, Math.max(0, at)), `rgba(3,32,34,${alpha})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    };
    shade(0, 0, 0, H, [[0, 0.92], [(frame.y - 20) / H, 0.35], [(frame.y + 120) / H, 0]]);
    if (L.beside) shade(0, 0, W, 0, [[(right - 160) / W, 0], [(right + 40) / W, 0.94], [1, 0.98]]);
    else shade(0, 0, 0, H, [[(low - 170) / H, 0], [(low + 60) / H, 0.94], [1, 0.98]]);
    if (prop === "camera") place(ctx, thing, right - (L.beside ? 190 : 90), low + 4, 420, -16);
    onFrame(ctx, () => drawFrame(ctx, kind, frame.w, frame.h));
  }

  /* Over it: the things that hold it, the result and the words. */
  const over = layer();
  const { ctx } = over;
  const b = brush(ctx, f, lang, mark);
  onFrame(ctx, () => {
    if (kind === "paper") {
      tape(ctx, 30, 14, -38);
      tape(ctx, frame.w - 30, 14, 38);
    }
    if (kind === "print" && prop === "camera") place(ctx, clip, frame.w * 0.62, -34, 190, 4);
  });
  if (prop === "magnifier" && !L.beside) place(ctx, thing, right + 22, low + 34, 400);
  if (prop === "phones") place(ctx, thing, right - (L.beside ? 124 : 84), frame.y + 54, 330, 24);
  if (prop === "mics" && !(shape === "post" && L.beside)) {
    // Large enough for the stems to run off the top of the picture.
    const size = Math.max(330, frame.y / 0.6);
    place(ctx, thing, shape === "wide" ? Math.max(640, right - 170) : 690, frame.y - size * 0.2, size);
  }

  const head = { post: 88, story: 206, wide: 88 }[shape];
  b.emblem(M, head, 46);
  b.big(counter ? t.card.counter : t.card.result, M + 112, head + 8, 62, "#fff", shape === "wide" ? 620 : 500);
  text(ctx, `PRAJA VISHWAS  ·  ${t.card.wing}`, M + 112, head + 48, 22, "rgba(255,255,255,.82)", { weight: 600, max: 520 });
  text(ctx, f.refNo, W - M, head - 4, 24, GOLD, { weight: 700, align: "right" });
  text(ctx, day(f.date, lang), W - M, head + 30, 21, "rgba(255,255,255,.82)", { weight: 500, align: "right" });
  b.tab(t.media[f.media], frame.x + 22, frame.y - 32);
  // Only a little of the plate covers the original, so that captions along its lower edge can still be read.
  b.plate(frame.x + frame.w / 2, low + plateDrop(frame.h), Math.max(450, Math.min(860, frame.w + 40)));

  let { y } = words;
  const end = words.y + words.h;
  if (f.claim) {
    text(ctx, t.claim, words.x, y + 24, 28, GOLD, { weight: 700 });
    const claim = b.fitted(ctx, `“${f.claim}”`, words.w, words.h * (L.beside ? 0.36 : 0.29), { size: 40, min: 24, weight: 500, lh: te ? 1.46 : 1.32 });
    paint(ctx, claim, words.x, y + 38, "rgba(255,255,255,.88)");
    y += 38 + claim.h + 22;
    b.rect(words.x, y, words.w, 2, "rgba(255,255,255,.2)");
    y += 24;
  }
  b.truthLabel(words.x, y + 28, words.w);
  const truth = b.fitted(ctx, f.truth, words.w, Math.max(60, end - y - 74), { size: L.beside && words.w < 560 ? 52 : 58, min: 25, weight: 700, lh: te ? 1.44 : 1.26 });
  paint(ctx, truth, words.x, y + 70, "#fff");
  b.sourceLine(words.x, L.bottom, words.w, GOLD, "rgba(255,255,255,.88)", words.w < 560);
  if (counter) {
    ctx.fillStyle = GOLD;
    roundRect(ctx, words.x, L.bottom + 28, words.w, 84, 14);
    ctx.fill();
    const note = b.fitted(ctx, t.card.dont, words.w - 36, 76, { size: 36, min: 20, weight: 800, lh: te ? 1.4 : 1.25, even: true });
    paint(ctx, note, words.x + 18, L.bottom + 70 - note.h / 2, c.teal950, { center: words.w - 36 });
  }
  if (draft) draftMark(over.canvas);

  const out = layer();
  return {
    canvas: out.canvas,
    cut: b.state.cut,
    /** Draws the release with this picture in the frame; time is how far the sound has played. */
    paint(source: CanvasImageSource | null, time = 0) {
      const g = out.ctx;
      g.drawImage(under.canvas, 0, 0);
      onFrame(g, () => {
        g.save();
        roundRect(g, inside.x, inside.y, inside.w, inside.h, round);
        g.clip();
        if (showing.kind === "audio") drawSound(g, inside, showing, time);
        else if (source) g.drawImage(source, inside.x, inside.y, inside.w, inside.h);
        g.restore();
      });
      g.drawImage(over.canvas, 0, 0);
      return out.canvas;
    },
  };
}
