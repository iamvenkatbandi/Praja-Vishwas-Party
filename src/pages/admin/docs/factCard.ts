import { factText, verdictColors, type Media } from "@/content/factcheck";
import { BODY, GOLD, block, brush, day, draftMark, ensureHeadFont, paint, sign, text, type FactCard } from "./factBrush";
import { SERIF, colors as c, ensureFonts, loadImage, roundRect } from "./canvas";
import type { Lang } from "./letter-lang";

/*
 * Ready-to-share pictures for the Fact Check Wing: a checked claim, an answer to false news, and plain information.
 * Each comes upright (Instagram, WhatsApp), in the full height of a phone (Status, Stories, Reels) and wide (X, Facebook, YouTube). Everything is drawn on a canvas,
 * so the preview and the download are the same picture. Releases that show the original clipping, photo, video or audio
 * are drawn in evidence.ts.
 */

/** story = the full height of a phone, for Status, Stories and Reels. */
export type CardShape = "post" | "story" | "wide";
export const cardSizes: Record<CardShape, { w: number; h: number }> = { post: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 }, wide: { w: 1600, h: 900 } };

const LINE = "#cfc7b2";
/**
 * Where the writing goes on the object in each background picture (public/factcheck, made in Blender): size, distance from the
 * centre, turn in degrees, and how far the name tab stands above it.
 */
const objects: Record<Media, { w: number; h: number; dx: number; dy: number; turn: number; tab: number; round: number }> = {
  news: { w: 940, h: 590, dx: 0, dy: 0, turn: 1.6, tab: 34, round: 0 },
  message: { w: 880, h: 550, dx: 0, dy: 0, turn: 1.5, tab: 50, round: 42 },
  video: { w: 900, h: 540, dx: 0, dy: 0, turn: -1.5, tab: 52, round: 20 },
  audio: { w: 840, h: 420, dx: -20, dy: 65, turn: 2, tab: 78, round: 36 },
  press: { w: 900, h: 450, dx: 0, dy: 75, turn: -1.5, tab: 0, round: 0 },
  photo: { w: 880, h: 580, dx: -10, dy: 5, turn: 2.2, tab: 30, round: 0 },
};

export type { FactCard };

/** Draws one card. `cut` is true when some text was too long and had to be shortened. A draft gets a mark across it. */
export async function drawFactCard(f: FactCard, lang: Lang, shape: CardShape, draft = false) {
  const r = await draw(f, lang, shape);
  if (draft) draftMark(r.canvas);
  return r;
}

async function draw(f: FactCard, lang: Lang, shape: CardShape, canvas = document.createElement("canvas")) {
  await Promise.all([ensureFonts(), ensureHeadFont()]);
  const mark = await loadImage("/brand/mark.png");
  const { w: W } = cardSizes[shape];
  canvas.width = W;
  canvas.height = cardSizes[shape].h;
  const ctx = canvas.getContext("2d")!;
  const t = factText[lang];
  const te = lang === "te";
  const { state, fitted, head, big, emblem, topBar, sourceLine, rect, tab, truthLabel, plate } = brush(ctx, f, lang, mark);
  const color = verdictColors[f.verdict];
  const post = shape !== "wide";
  // A story is the post moved down, with more room for the words, clear of the buttons that WhatsApp and Instagram put on it.
  const [down, more] = shape === "story" ? [150, 170] : [0, 0];
  const H = post ? cardSizes.post.h : cardSizes.wide.h;
  const M = post ? 84 : 76;
  const scene = f.kind === "result" ? f.media : f.kind;
  ctx.drawImage(await loadImage(`/factcheck/${scene}-${shape}.webp`), 0, 0, W, canvas.height);
  ctx.translate(0, down);

  const fade = (x0: number, y0: number, x1: number, y1: number, stops: [number, number][]) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(4,36,38,${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, -down, W, canvas.height);
  };
  if (f.kind === "result") {
    if (post) {
      fade(0, 0, 0, H, [[0, 0.88], [0.1, 0.55], [0.2, 0], [0.57, 0], [0.68, 0.93], [1, 1]]);
    } else {
      fade(0, 0, W, 0, [[0, 0], [0.54, 0], [0.63, 0.94], [1, 1]]);
      fade(0, 0, 0, H, [[0, 0.75], [0.2, 0]]);
    }
    topBar(M, W - M, post ? 64 : 74, true);

    /* What was checked, written on the surface of the object in the picture. */
    const k = post ? 1 : 0.93;
    const o = objects[f.media];
    const [cx, cy] = post ? [540, 560] : [470, 460];
    const w = o.w * k;
    const h = o.h * k;
    ctx.save();
    ctx.translate(cx + o.dx * k, cy + o.dy * k);
    ctx.rotate((-o.turn * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
    const quote = `“${f.claim}”`;
    // The plate with the result covers the lower edge of the object, so text ends above it.
    const floor = h - 96;
    if (f.media === "news") {
      rect(48, 44, w - 96, 5, "#2a2723");
      if (f.seenOn) text(ctx, f.seenOn, 48, 84, 24, "#4b463d", { weight: 600, max: w * 0.6 });
      rect(48, 100, w - 96, 2, "#2a2723");
      const b = fitted(ctx, f.claim, w - 100, h * 0.57 - 118, { size: 78, min: 28, weight: 800, family: SERIF, lh: te ? 1.36 : 1.16 });
      paint(ctx, b, 50, 108 + (h * 0.57 - 118 - b.h) / 2, "#1b1916");
    } else if (f.media === "video") {
      ctx.save();
      roundRect(ctx, 0, 0, w, h, o.round);
      ctx.clip();
      const g = ctx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.4, w * 0.62);
      g.addColorStop(0, "#3f6f86");
      g.addColorStop(0.55, "#17323f");
      g.addColorStop(1, "#070d12");
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.restore();
      const py = h * 0.235;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.5)";
      ctx.shadowBlur = 24;
      ctx.fillStyle = "rgba(255,255,255,.95)";
      ctx.beginPath();
      ctx.arc(w / 2, py, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 19, py - 31); ctx.lineTo(w / 2 + 35, py); ctx.lineTo(w / 2 - 19, py + 31);
      ctx.fill();
      const bh = floor - h * 0.42 - 26;
      const b = fitted(ctx, quote, w - 110, bh, { even: true, size: 58, min: 26, weight: 600, lh: te ? 1.5 : 1.32 });
      paint(ctx, b, 55, h * 0.42 + (bh - b.h) / 2, "#fff", { center: w - 110 });
      rect(40, h - 54, w - 80, 7, "rgba(255,255,255,.35)");
      rect(40, h - 54, (w - 80) * 0.22, 7, color);
    } else if (f.media === "audio") {
      // A sound wave, the same on every card.
      const n = 46;
      const ww = w * 0.62;
      for (let i = 0; i < n; i++) {
        const v = Math.abs(Math.sin(i * 0.9) * 0.55 + Math.sin(i * 0.37 + 1) * 0.45) * (0.45 + 0.55 * Math.sin((Math.PI * (i + 0.5)) / n));
        const bh = 12 + v * h * 0.25;
        ctx.fillStyle = i < n * 0.4 ? GOLD : "rgba(255,255,255,.55)";
        roundRect(ctx, 44 + (i * ww) / n, h * 0.2 - bh / 2, (ww / n) * 0.55, bh, 4);
        ctx.fill();
      }
      const top = h * 0.38;
      const b = fitted(ctx, quote, w - 100, floor - top, { size: 48, min: 25, weight: 600, lh: te ? 1.48 : 1.3 });
      paint(ctx, b, 48, top + (floor - top - b.h) / 2, "#fff");
    } else if (f.media === "press") {
      const top = 84;
      const b = fitted(ctx, quote, w - 110, floor - top, { even: true, ...head(76, 27) });
      paint(ctx, b, 55, top + (floor - top - b.h) / 2, "#1b2b2c", { center: w - 110 });
    } else if (f.media === "photo") {
      const e = 34;
      const ih = h * 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.rect(e, e, w - e * 2, ih);
      ctx.clip();
      const g = ctx.createLinearGradient(0, e, 0, e + ih);
      g.addColorStop(0, "#5d8a99");
      g.addColorStop(0.62, "#e9b56b");
      g.addColorStop(1, "#d98a45");
      ctx.fillStyle = g;
      ctx.fillRect(e, e, w, ih);
      ctx.fillStyle = "rgba(255,240,205,.95)";
      ctx.beginPath();
      ctx.arc(w * 0.62, e + ih * 0.55, 36, 0, Math.PI * 2);
      ctx.fill();
      const hills = (base: number, high: number, step: number, col: string) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 6) ctx.lineTo(x, e + ih * base - high * (Math.sin(x / step) * 0.6 + Math.sin(x / (step * 0.43) + 2) * 0.4));
        ctx.lineTo(w, h);
        ctx.fill();
      };
      hills(0.72, 34, 120, "#4d6b66");
      hills(0.88, 20, 84, "#23423f");
      ctx.restore();
      const top = e + ih + 14;
      const b = fitted(ctx, quote, w - 90, floor - top, { even: true, size: 46, min: 24, weight: 600, lh: te ? 1.42 : 1.28 });
      paint(ctx, b, 45, top + (floor - top - b.h) / 2, "#1b2b2c", { center: w - 90 });
    } else {
      // A forwarded message, in no app's own design.
      const bw = w - 150;
      const b = fitted(ctx, f.claim, bw - 76, floor - 40 - 116, { size: 48, min: 25, weight: 500, lh: te ? 1.5 : 1.34 });
      const bh = b.h + 116;
      const y = 40 + (floor - 40 - bh) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,.28)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.roundRect(46, y, bw, bh, [6, 26, 26, 26]);
      ctx.moveTo(48, y); ctx.lineTo(22, y); ctx.lineTo(48, y + 30);
      ctx.fill();
      ctx.restore();
      ctx.font = `500 25px ${BODY}`;
      ctx.fillStyle = "#6b7778";
      ctx.fillText(`»  ${t.card.forwarded}`, 84, y + 54);
      paint(ctx, b, 84, y + 76, "#16211f");
    }
    ctx.restore();

    const objTop = cy + o.dy * k - h / 2;
    const px = cx;
    const py = cy + o.dy * k + h / 2 + (post ? 2 : 10);
    tab(t.media[f.media], post ? M : 60, Math.max(post ? 212 : 132, objTop - o.tab));

    plate(px, py, post ? 860 : 760);

    if (post) {
      big(t.card.result, M, 170, 76, "#fff", 700);
      truthLabel(M, 1016, W - M * 2);
      paint(ctx, fitted(ctx, f.truth, W - M * 2, 196 + more, { size: more ? 74 : 54, min: 27, weight: 600, lh: te ? 1.46 : 1.3 }), M, 1054, "#fff");
      sourceLine(M, 1302 + more, W - M * 2, GOLD, "rgba(255,255,255,.85)");
    } else {
      const x = 1000;
      const tw2 = W - M - x;
      big(t.card.result, x, 216, 80, "#fff", tw2);
      rect(x, 256, 96, 6, GOLD);
      truthLabel(x, 322, tw2);
      paint(ctx, fitted(ctx, f.truth, tw2, 390, { size: 48, min: 26, weight: 600, lh: te ? 1.5 : 1.34 }), x, 366, "#fff");
      rect(x, 798, tw2, 2, "rgba(255,255,255,.2)");
      sourceLine(x, 842, tw2, GOLD, "rgba(255,255,255,.85)");
    }
    return { canvas, cut: state.cut };
  }

  if (f.kind === "counter") {
    // Torn away: the false news on red paper, and the truth, larger, on what lies under it.
    const fake = t.card.fakeOther[f.verdict] ?? t.card.fake;
    const falseSide = (x: number, y: number, w: number, h: number) => {
      sign(ctx, "cross", x + 32, y + 32, 32, "#fff", "#b3261e");
      big(fake, x + 84, y + 50, 52, "#fff", w - 84);
      const b = fitted(ctx, f.claim, w, h - 96, { size: 52, min: 26, weight: 500, lh: te ? 1.48 : 1.34 });
      paint(ctx, b, x, y + 90 + Math.min(34, (h - 96 - b.h) / 2), "#fff");
    };
    const trueSide = (x: number, y: number, w: number, h: number) => {
      truthLabel(x, y + 30, w);
      const b = fitted(ctx, f.truth, w, h - 92, { ...head(76, 34) });
      paint(ctx, b, x, y + 84 + Math.min(40, (h - 92 - b.h) / 2), "#fff");
    };
    if (post) {
      topBar(M, W - M, 84, true);
      falseSide(M, 222, W - M * 2, 384);
      trueSide(M, 706, W - M * 2, 408 + more);
      sourceLine(M, 1158 + more, W - M * 2, GOLD, "rgba(255,255,255,.9)");
      big(t.card.dont, W / 2, 1292 + more, 46, c.teal950, W - 130, "center");
    } else {
      const x = 724;
      topBar(x, W - M, 80, true);
      falseSide(60, 130, 530, 610);
      trueSide(x, 172, W - x - M, 510);
      sourceLine(x, 744, W - x - M, GOLD, "rgba(255,255,255,.9)");
      big(t.card.dont, W / 2, 864, 44, c.teal950, W - 160, "center");
    }
    return { canvas, cut: state.cut };
  }

  // Information: a headline and up to four facts on a clipboard.
  const points = f.points.filter((p) => p.trim()).slice(0, 4);
  const facts = (x: number, y: number, w: number, h: number) => {
    const list = points.length ? points : f.truth ? [f.truth] : [];
    if (!list.length) return;
    // All facts share one letter size: the largest at which the longest set fits.
    const gap = 30;
    const each = (size: number) => list.map((p) => block(ctx, p, w - 100, 9999, { size, min: size, weight: 600, lh: te ? 1.48 : 1.34 }));
    let size = 42;
    let rows = each(size);
    const total = () => rows.reduce((s, r) => s + Math.max(r.h, 66), 0) + gap * 2 * (rows.length - 1);
    while (size > 24 && total() > h) rows = each((size -= 2));
    if (total() > h) {
      state.cut = true;
      rows = list.map((p) => block(ctx, p, w - 100, (h - gap * 2 * (list.length - 1)) / list.length, { size, min: size, weight: 600, lh: te ? 1.48 : 1.34 }));
    }
    const spare = Math.min(26, Math.max(0, h - total()) / (rows.length * 2));
    rows.forEach((r, i) => {
      const rh = Math.max(r.h, 66);
      ctx.strokeStyle = c.teal700;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x + 33, y + 33, 31, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, String(i + 1), x + 33, y + 44, 31, c.teal700, { weight: 700, align: "center" });
      paint(ctx, r, x + 100, y + Math.max(0, (66 - r.h) / 2), c.ink);
      y += rh + gap + spare;
      if (i < rows.length - 1) rect(x + 100, y, w - 100, 2, LINE);
      y += gap + spare;
    });
  };
  if (post) {
    topBar(M, W - M, 80, true);
    const b = fitted(ctx, f.title, W - M * 2, 202, { ...head(80, 38) });
    paint(ctx, b, M, 134 + (202 - b.h) / 2, "#fff");
    facts(134, 476, 800, 636 + more);
    rect(134, 1156 + more, 812, 2, LINE);
    sourceLine(134, 1200 + more, 800, c.teal700, c.muted);
    text(ctx, t.card.foot, W / 2, 1316 + more, 27, GOLD, { weight: 700, align: "center" });
  } else {
    emblem(M, 90, 40);
    text(ctx, "PRAJA VISHWAS", M + 98, 88, 26, "#fff", { weight: 700, spacing: 3 });
    text(ctx, t.card.wing, M + 98, 119, 22, "rgba(255,255,255,.8)", { weight: 500 });
    text(ctx, t.card.info, M, 246, 32, GOLD, { weight: 700 });
    paint(ctx, fitted(ctx, f.title, 520, 480, { ...head(80, 36) }), M, 272, "#fff");
    text(ctx, [f.refNo, day(f.date, lang)].filter(Boolean).join("   "), M, 834, 24, "rgba(255,255,255,.8)", { weight: 500 });
    facts(720, 212, 730, 500);
    rect(720, 752, 750, 2, LINE);
    sourceLine(720, 796, 750, c.teal700, c.muted);
  }
  return { canvas, cut: state.cut };
}
