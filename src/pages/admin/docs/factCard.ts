import teluguUrl from "@fontsource/ramabhadra/files/ramabhadra-telugu-400-normal.woff2?url";
import { factText, verdictColors, type ReleaseKind, type Verdict } from "@/content/factcheck";
import { colors as c, ensureFonts, fit, loadImage, markSilhouette, roundRect, wrap } from "./canvas";
import type { Lang } from "./letter-lang";

/*
 * Ready-to-share pictures for the Fact Check Wing: a checked claim, an answer to false news, and plain information.
 * Each comes upright (Instagram, WhatsApp) and wide (X, Facebook, YouTube). Everything is drawn on a canvas,
 * so the preview and the download are the same picture.
 */

export type CardShape = "post" | "wide";
export const cardSizes: Record<CardShape, { w: number; h: number }> = { post: { w: 1080, h: 1350 }, wide: { w: 1600, h: 900 } };

/** Two designs for a checked claim: a news clipping with a stamp across it, or a clean card with a coloured band. */
export type CardLook = "stamp" | "clean";

export const cardLooks: Record<CardLook, string> = { stamp: "News clipping with stamp", clean: "Clean card" };

export interface FactCard {
  kind: ReleaseKind;
  look: CardLook;
  verdict: Verdict;
  refNo: string;
  date: string; // YYYY-MM-DD
  title: string;
  claim: string;
  truth: string;
  points: string[];
  seenOn: string;
  sources: string[];
  /** A picture of the claim (screenshot), from the computer of the person making the card. Never sent anywhere. */
  picture?: HTMLImageElement | null;
}

const CREAM = "#fbf6ec";
const LINE = "#e2dccb";
const GOLD = "#fdbe16";
const HEAD = `"PVP Ramabhadra", "Noto Sans Telugu Variable", "Inter Variable", sans-serif`;
const BODY = `"Inter Variable", "Noto Sans Telugu Variable", sans-serif`;

let headFont: Promise<unknown> | null = null;
/** The heading font of the party's posts. Its అ looks odd, so that one letter is left to Noto Sans Telugu. */
function ensureHeadFont() {
  return (headFont ??= new FontFace("PVP Ramabhadra", `url(${teluguUrl})`, { unicodeRange: "U+0C00-0C04, U+0C06-0C7F, U+200C-200D" })
    .load()
    .then((f) => document.fonts.add(f))
    .catch(() => {}));
}

type Ctx = CanvasRenderingContext2D;
interface Block { lines: string[]; font: string; size: number; lh: number; h: number; cut: boolean }

/** The largest size at which the text fits the box. If it does not fit even at the smallest, the rest is cut and `cut` is set. */
function block(ctx: Ctx, text: string, w: number, maxH: number, o: { size: number; min: number; weight?: number; family?: string; lh?: number }): Block {
  const { weight = 600, family = BODY, lh: ratio = 1.5 } = o;
  for (let size = o.size; ; size -= 2) {
    const font = `${weight} ${size}px ${family}`;
    ctx.font = font;
    const lines = wrap(ctx, text.trim(), w);
    const lh = Math.round(size * ratio);
    // A long word is made smaller, not broken in the middle.
    const wordsFit = text.split(/\s+/).every((x) => ctx.measureText(x).width <= w);
    if ((wordsFit && lines.length * lh <= maxH) || size - 2 < o.min) {
      const room = Math.max(1, Math.floor(maxH / lh));
      const cut = lines.length > room;
      const shown = cut ? lines.slice(0, room) : lines;
      if (cut) shown[room - 1] = fit(ctx, `${shown[room - 1]}…`, w);
      return { lines: shown, font, size, lh, h: shown.length * lh, cut };
    }
  }
}

function paint(ctx: Ctx, b: Block, x: number, y: number, color: string, o: { center?: number } = {}) {
  ctx.font = b.font;
  b.lines.forEach((t, i) => {
    const w = ctx.measureText(t).width;
    const lx = o.center ? x + (o.center - w) / 2 : x;
    const base = y + i * b.lh + b.lh * 0.5 + b.size * 0.34;
    ctx.fillStyle = color;
    ctx.fillText(t, lx, base);
  });
  return y + b.h;
}

function text(ctx: Ctx, t: string, x: number, y: number, size: number, color: string, o: { weight?: number; family?: string; align?: CanvasTextAlign; spacing?: number; max?: number } = {}) {
  ctx.font = `${o.weight ?? 600} ${size}px ${o.family ?? BODY}`;
  // Telugu letters must never be spaced out.
  ctx.letterSpacing = o.spacing && !/[\u0C00-\u0C7F]/.test(t) ? `${o.spacing}px` : "0px";
  ctx.fillStyle = color;
  ctx.textAlign = o.align ?? "left";
  const shown = o.max ? fit(ctx, t, o.max) : t;
  ctx.fillText(shown, x, y);
  const w = ctx.measureText(shown).width;
  ctx.textAlign = "left";
  ctx.letterSpacing = "0px";
  return w;
}

function sign(ctx: Ctx, kind: "cross" | "tick" | "bang" | "half", x: number, y: number, r: number, disc: string, ink: string) {
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = r * 0.24;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "cross") {
    const d = r * 0.38;
    ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d);
    ctx.stroke();
  } else if (kind === "tick") {
    ctx.moveTo(x - r * 0.42, y + r * 0.04); ctx.lineTo(x - r * 0.1, y + r * 0.36); ctx.lineTo(x + r * 0.45, y - r * 0.32);
    ctx.stroke();
  } else if (kind === "bang") {
    ctx.moveTo(x, y - r * 0.48); ctx.lineTo(x, y + r * 0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + r * 0.46, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(x, y, r * 0.52, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.lineWidth = r * 0.12;
    ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }
}
const signOf: Record<Verdict, "cross" | "tick" | "bang" | "half"> = { false: "cross", altered: "cross", misleading: "bang", partly: "half", unproven: "bang", true: "tick" };

const months = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  te: ["జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జులై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"],
};
function day(iso: string, lang: Lang) {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${months[lang][m - 1]} ${y}` : "";
}

/** Draws one card. `cut` is true when some text was too long and had to be shortened. A draft gets a mark across it. */
export async function drawFactCard(f: FactCard, lang: Lang, shape: CardShape, draft = false) {
  const r = await draw(f, lang, shape);
  if (draft) {
    const { w, h } = cardSizes[shape];
    const ctx = r.canvas.getContext("2d")!;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.5);
    ctx.font = `800 ${shape === "post" ? 250 : 270}px ${BODY}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(255,255,255,.5)";
    ctx.fillStyle = "rgba(15,35,36,.3)";
    ctx.strokeText("DRAFT", 0, 90);
    ctx.fillText("DRAFT", 0, 90);
    ctx.restore();
  }
  return r;
}

async function draw(f: FactCard, lang: Lang, shape: CardShape, canvas = document.createElement("canvas")) {
  await Promise.all([ensureFonts(), ensureHeadFont()]);
  const mark = await loadImage("/brand/mark.png");
  const { w: W, h: H } = cardSizes[shape];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const t = factText[lang];
  const other = factText[lang === "te" ? "en" : "te"];
  const te = lang === "te";
  let cut = false;
  const fitted = (...a: Parameters<typeof block>) => {
    const b = block(...a);
    cut ||= b.cut;
    return b;
  };
  /** Headline type: Ramabhadra for Telugu, heavy Inter for English, which needs less room between lines. */
  const head = (size: number, min: number) => (te ? { size, min, weight: 400, family: HEAD, lh: 1.42 } : { size: size * 0.92, min: min * 0.92, weight: 800, family: BODY, lh: 1.2 });
  const big = (s: string, x: number, y: number, size: number, color: string, max: number, align: CanvasTextAlign = "left") => {
    const telugu = /[\u0C00-\u0C7F]/.test(s);
    const [weight, family] = telugu ? [400, HEAD] : [800, BODY];
    let z = telugu ? size : size * 0.9;
    ctx.font = `${weight} ${z}px ${family}`;
    while (z > 24 && ctx.measureText(s).width > max) ctx.font = `${weight} ${(z -= 2)}px ${family}`;
    return text(ctx, s, x, y, z, color, { weight, family, align });
  };
  const emblem = (x: number, y: number, r: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + r, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(mark, x, y - r, r * 2, r * 2);
    ctx.restore();
  };
  const topBar = (x: number, right: number, y: number, dark: boolean) => {
    emblem(x, y, 36);
    text(ctx, "PRAJA VISHWAS", x + 90, y - 2, 25, dark ? "#fff" : c.teal700, { weight: 700, spacing: 3 });
    text(ctx, t.card.wing, x + 90, y + 28, 21, dark ? "rgba(255,255,255,.75)" : c.muted, { weight: 500 });
    text(ctx, f.refNo, right, y - 2, 23, dark ? GOLD : c.teal700, { weight: 700, align: "right", spacing: 1 });
    text(ctx, day(f.date, lang), right, y + 28, 21, dark ? "rgba(255,255,255,.75)" : c.muted, { weight: 500, align: "right" });
  };
  const sourceLine = (x: number, y: number, w: number, label: string, color: string) => {
    const list = f.sources.filter(Boolean);
    if (!list.length) return;
    const lw = text(ctx, `${list.length > 1 ? t.card.sources : t.card.source}:`, x, y, 23, label, { weight: 700 });
    text(ctx, list.join("  ·  "), x + lw + 12, y, 23, color, { weight: 500, max: w - lw - 12 });
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  /** The screenshot of the claim, cropped to the box, with a coloured bar across it so it cannot be passed on as real. */
  const picture = (x: number, y: number, w: number, h: number, bar: string, word: string) => {
    const p = f.picture;
    if (!p) return;
    ctx.save();
    roundRect(ctx, x, y, w, h, 16);
    ctx.clip();
    const s = Math.max(w / p.naturalWidth, h / p.naturalHeight);
    ctx.drawImage(p, x + (w - p.naturalWidth * s) / 2, y + (h - p.naturalHeight * s) / 2, p.naturalWidth * s, p.naturalHeight * s);
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(-0.32);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = bar;
    ctx.fillRect(-w - h, -34, (w + h) * 2, 68);
    ctx.globalAlpha = 1;
    big(word, 0, 13, 40, "#fff", w * 0.92, "center");
    ctx.restore();
  };

  const color = verdictColors[f.verdict];
  const word = t.verdicts[f.verdict];
  const M = shape === "post" ? 84 : 76;

  if (f.kind === "result" && f.look === "stamp") {
    rect(0, 0, W, H, c.teal800);
    const post = shape === "post";
    topBar(M, W - M, post ? 92 : 82, true);

    /* The claim as a paper clipping, a little tilted, with the result stamped over its corner. */
    const [x, y, w, h] = post ? [M, 192, W - M * 2, 560] : [M, 164, 800, 526];
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(-0.026);
    ctx.translate(-w / 2, -h / 2);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.4)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 26;
    rect(0, 0, w, h, "#f6f0e0");
    ctx.restore();
    const p = 54;
    rect(p, 48, w - p * 2, 5, "#222");
    text(ctx, t.claim, p, 92, 26, "#222", { weight: 700 });
    if (f.seenOn) text(ctx, f.seenOn, w - p, 92, 24, "#444", { weight: 500, align: "right", max: 400 });
    rect(p, 114, w - p * 2, 2, "#222");
    const linesTop = h - 160;
    const pw = f.picture ? Math.min(290, w * 0.34) : 0;
    if (pw) picture(p, 144, pw, h - 144 - 48, color, word);
    const left = p + (pw ? pw + 34 : 0);
    const b = fitted(ctx, f.claim, w - left - p, linesTop - 140 - 24, { size: 60, min: 27, weight: 700, family: te ? `"Fraunces Variable", "Noto Serif Telugu Variable", serif` : `"Fraunces Variable", serif`, lh: te ? 1.42 : 1.22 });
    paint(ctx, b, left, 140, c.ink);
    // Grey bars stand for the small print, so this can never be read as a real newspaper page.
    const bars = (bx: number, bw: number) => {
      for (let i = 0; i < 5; i++) rect(bx, linesTop + i * 23, i === 4 ? bw * 0.6 : bw, 9, "#dcd3bd");
    };
    if (pw) bars(left, w - left - p);
    else {
      bars(p, (w - p * 2 - 40) / 2);
      bars(w / 2 + 20, (w - p * 2 - 40) / 2);
    }
    ctx.restore();

    const stampFont = (s: string, max: number) => {
      const telugu = /[\u0C00-\u0C7F]/.test(s);
      let z = telugu ? 140 : 112;
      do ctx.font = telugu ? `400 ${z}px ${HEAD}` : `800 ${z}px ${BODY}`;
      while (ctx.measureText(s).width > max && (z -= 2) > 30);
      return { z, w: ctx.measureText(s).width };
    };
    const label = te ? word : word.toUpperCase();
    const st = stampFont(label, 520);
    const sw = Math.max(st.w + 96, 300);
    const sh = st.z * (te ? 1.42 : 1.25) + 44;
    ctx.save();
    ctx.translate(x + w - sw / 2 + 4, y + h - 46);
    ctx.rotate(-0.17);
    ctx.fillStyle = "rgba(246,240,224,.95)";
    ctx.strokeStyle = color;
    roundRect(ctx, -sw / 2, -sh / 2, sw, sh, 24);
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.stroke();
    roundRect(ctx, -sw / 2 + 16, -sh / 2 + 16, sw - 32, sh - 32, 13);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(label, 0, st.z * (te ? 0.27 : 0.36));
    ctx.textAlign = "left";
    ctx.restore();

    const tx = post ? M : M + w + 64;
    const tw = W - M - tx;
    const ty = post ? 868 : 196;
    sign(ctx, "tick", tx + 28, ty + 26, 28, GOLD, c.teal950);
    big(t.truth, tx + 76, ty + 42, 46, GOLD, tw - 76);
    paint(ctx, fitted(ctx, f.truth, tw, post ? 270 : 500, { size: 46, min: 27, weight: 600, lh: te ? 1.52 : 1.36 }), tx, ty + 82, "#fff");
    const foot = post ? 1250 : H - 78;
    rect(M, foot - 14, W - M * 2, 2, "rgba(255,255,255,.2)");
    sourceLine(M, foot + 28, W - M * 2, GOLD, "rgba(255,255,255,.85)");
    rect(0, H - 14, W, 14, GOLD);
    return { canvas, cut };
  }

  if (f.kind === "result") {
    rect(0, 0, W, H, CREAM);
    const claimBox = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.shadowColor = "rgba(5,43,45,.10)";
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = "#fff";
      roundRect(ctx, x, y, w, h, 26);
      ctx.fill();
      ctx.restore();
      const pw = f.picture ? Math.min(270, w * 0.33) : 0;
      if (pw) picture(x + w - pw - 28, y + 28, pw, h - 56, color, word);
      const iw = w - 88 - (pw ? pw + 24 : 0);
      text(ctx, t.claim, x + 44, y + 62, 27, c.gold600, { weight: 700 });
      const foot = f.seenOn ? 50 : 0;
      const b = fitted(ctx, f.claim ? `“${f.claim}”` : "", iw, h - 108 - foot, { size: 46, min: 26, weight: 600, lh: te ? 1.5 : 1.34 });
      paint(ctx, b, x + 44, y + 82 + Math.max(0, (h - 108 - foot - b.h) / 2), c.ink);
      if (foot) text(ctx, `${t.seenOn}: ${f.seenOn}`, x + 44, y + h - 34, 23, c.muted, { weight: 500, max: iw });
    };
    if (shape === "post") {
      topBar(M, W - M, 92, false);
      rect(M, 154, W - M * 2, 2, LINE);
      const hw = big(t.card.result, M, 250, 74, c.teal700, 700);
      rect(M, 278, 92, 6, GOLD);
      text(ctx, other.card.result, M + hw + 24, 246, 28, c.muted, { weight: 500 });
      claimBox(M, 322, W - M * 2, 356);
      // The result runs from edge to edge, the first thing seen in a feed.
      rect(0, 724, W, 206, color);
      sign(ctx, signOf[f.verdict], M + 66, 827, 66, "#fff", color);
      big(word, M + 168, 846, 100, "#fff", W - M * 2 - 168);
      text(ctx, other.verdicts[f.verdict].toUpperCase(), M + 172, 904, 24, "rgba(255,255,255,.85)", { weight: 600, spacing: 3 });
      text(ctx, t.truth, M, 994, 30, c.teal700, { weight: 700 });
      const b = fitted(ctx, f.truth, W - M * 2, 200, { size: 42, min: 26, weight: 600, lh: te ? 1.5 : 1.36 });
      paint(ctx, b, M, 1012, c.ink);
      rect(M, 1236, W - M * 2, 2, LINE);
      sourceLine(M, 1282, W - M * 2, c.teal700, c.muted);
      rect(0, H - 34, W, 34, c.teal800);
      rect(0, H - 44, W, 10, GOLD);
    } else {
      const px = 1090;
      topBar(M, px - 64, 86, false);
      rect(M, 146, px - 64 - M, 2, LINE);
      claimBox(M, 184, px - 64 - M, 306);
      text(ctx, t.truth, M, 552, 28, c.teal700, { weight: 700 });
      const b = fitted(ctx, f.truth, px - 64 - M, 210, { size: 42, min: 25, weight: 600, lh: te ? 1.5 : 1.36 });
      paint(ctx, b, M, 568, c.ink);
      rect(M, 806, px - 64 - M, 2, LINE);
      sourceLine(M, 850, px - 64 - M, c.teal700, c.muted);
      rect(px, 0, W - px, H, color);
      rect(px, 0, 12, H, GOLD);
      const cx = (px + 12 + W) / 2;
      text(ctx, t.card.result, cx, 150, 34, "#fff", { weight: 700, align: "center" });
      sign(ctx, signOf[f.verdict], cx, 370, 128, "#fff", color);
      const wb = fitted(ctx, word, W - px - 72, 210, { ...head(104, 44) });
      paint(ctx, wb, px + 48, 560, "#fff", { center: W - px - 84 });
      text(ctx, other.verdicts[f.verdict].toUpperCase(), cx, 560 + wb.h + 46, 27, "rgba(255,255,255,.85)", { weight: 600, spacing: 3, align: "center" });
    }
    return { canvas, cut };
  }

  if (f.kind === "counter") {
    const fake = t.card.fakeOther[f.verdict] ?? t.card.fake;
    // The truth takes more room and larger letters than the false news, so it is what people remember.
    const falseSide = (x: number, y: number, w: number, h: number) => {
      const pw = f.picture ? Math.min(270, w * 0.33) : 0;
      if (pw) picture(x + w - pw, y, pw, h, color, word);
      const iw = w - (pw ? pw + 32 : 0);
      sign(ctx, "cross", x + 27, y + 27, 27, "#fff", color);
      big(fake, x + 74, y + 41, 42, "#fff", iw - 74);
      const b = fitted(ctx, f.claim, iw, h - 84, { size: 50, min: 25, weight: 500, lh: te ? 1.5 : 1.36 });
      paint(ctx, b, x, y + 80 + Math.min(40, (h - 84 - b.h) / 2), "#fff");
    };
    const trueSide = (x: number, y: number, w: number, h: number) => {
      sign(ctx, "tick", x + 34, y + 34, 34, GOLD, c.teal950);
      big(t.truth, x + 90, y + 51, 50, GOLD, w - 90);
      const b = fitted(ctx, f.truth, w, h - 100, { ...head(66, 34) });
      paint(ctx, b, x, y + 94 + Math.max(0, Math.min(40, (h - 100 - b.h) / 2)), "#fff");
    };
    const rays = (cx: number, cy: number, r: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.07;
      ctx.drawImage(markSilhouette(mark, "#ffffff"), cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
    };
    if (shape === "post") {
      rect(0, 0, W, H, c.teal800);
      topBar(M, W - M, 92, true);
      const top = 154;
      const mid = 560;
      rect(0, top, W, mid - top, color);
      falseSide(M, top + 48, W - M * 2, mid - top - 86);
      rays(W - 150, 990, 420);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 40, mid - 1); ctx.lineTo(W / 2 + 40, mid - 1); ctx.lineTo(W / 2, mid + 36);
      ctx.fill();
      trueSide(M, mid + 74, W - M * 2, 470);
      sourceLine(M, 1166, W - M * 2, GOLD, "rgba(255,255,255,.85)");
      rect(0, H - 146, W, 146, GOLD);
      big(t.card.dont, W / 2, H - 58, 44, c.teal950, W - 110, "center");
    } else {
      rect(0, 0, W, H, c.teal800);
      topBar(M, W - M, 82, true);
      const top = 146;
      const mid = 650;
      const bottom = H - 104;
      rays(W - 190, 470, 360);
      rect(0, top, mid, bottom - top, color);
      falseSide(M, top + 56, mid - M - 60, bottom - top - 100);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(mid - 1, 430); ctx.lineTo(mid + 34, 470); ctx.lineTo(mid - 1, 510);
      ctx.fill();
      trueSide(mid + 76, top + 56, W - mid - 76 - M, bottom - top - 140);
      sourceLine(mid + 76, bottom - 36, W - mid - 76 - M, GOLD, "rgba(255,255,255,.85)");
      rect(0, bottom, W, H - bottom, GOLD);
      big(t.card.dont, W / 2, H - 36, 42, c.teal950, W - 160, "center");
    }
    return { canvas, cut };
  }

  // Information: a headline and up to four facts.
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
      cut = true;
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
  rect(0, 0, W, H, CREAM);
  if (shape === "post") {
    rect(0, 0, W, 500, c.teal800);
    topBar(M, W - M, 92, true);
    rect(M, 154, W - M * 2, 2, "rgba(255,255,255,.18)");
    text(ctx, t.card.info, M, 218, 31, GOLD, { weight: 700 });
    const b = fitted(ctx, f.title, W - M * 2, 226, { ...head(80, 40) });
    paint(ctx, b, M, 240 + (226 - b.h) / 2, "#fff");
    rect(0, 500, W, 10, GOLD);
    facts(M, 566, W - M * 2, 620);
    rect(M, 1236, W - M * 2, 2, LINE);
    sourceLine(M, 1282, W - M * 2, c.teal700, c.muted);
    rect(0, H - 34, W, 34, c.teal800);
  } else {
    const px = 640;
    rect(0, 0, px, H, c.teal800);
    rect(px, 0, 10, H, GOLD);
    emblem(M, 100, 42);
    text(ctx, "PRAJA VISHWAS", M + 104, 97, 26, "#fff", { weight: 700, spacing: 3 });
    text(ctx, t.card.wing, M + 104, 129, 22, "rgba(255,255,255,.75)", { weight: 500 });
    text(ctx, t.card.info, M, 268, 31, GOLD, { weight: 700 });
    const b = fitted(ctx, f.title, px - M - 50, 420, { ...head(78, 36) });
    paint(ctx, b, M, 294, "#fff");
    text(ctx, `${f.refNo}   ${day(f.date, lang)}`, M, 840, 23, "rgba(255,255,255,.75)", { weight: 500 });
    facts(px + 80, 92, W - px - 80 - M, 660);
    rect(px + 80, 800, W - px - 80 - M, 2, LINE);
    sourceLine(px + 80, 846, W - px - 80 - M, c.teal700, c.muted);
  }
  return { canvas, cut };
}
