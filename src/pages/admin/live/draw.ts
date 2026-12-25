import { SANS, fitFont, wrap } from "../docs/canvas";
import { H, W, palette, type Box, type Fit, type Scene, type Source } from "./types";

/* Draws one scene on a canvas. Used for the preview, the live picture and the change between two scenes. */

type Ctx = CanvasRenderingContext2D;
export interface Picture { image: CanvasImageSource; w: number; h: number }
/** Gives the current picture of a source, or null when there is none (camera off, still loading). */
export type PictureOf = (s: Source) => Picture | null;

/** Where the picture goes in the box, and which part of it is used. */
function place(p: Picture, b: Box, fit: Fit) {
  if (fit === "contain") {
    const k = Math.min(b.w / p.w, b.h / p.h);
    const [w, h] = [p.w * k, p.h * k];
    return [0, 0, p.w, p.h, b.x + (b.w - w) / 2, b.y + (b.h - h) / 2, w, h] as const;
  }
  const k = Math.max(b.w / p.w, b.h / p.h);
  const [w, h] = [b.w / k, b.h / k];
  return [(p.w - w) / 2, (p.h - h) / 2, w, h, b.x, b.y, b.w, b.h] as const;
}

function drawText(g: Ctx, s: Extract<Source, { kind: "text" }>) {
  const { x, y, w, h } = s.box;
  if (s.back !== "none") {
    g.fillStyle = palette[s.back];
    g.fillRect(x, y, w, h);
  }
  const pad = s.back === "none" ? 0 : 24;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.font = `700 ${s.size}px ${SANS}`;
  g.fillStyle = palette[s.color];
  g.textAlign = s.align;
  g.textBaseline = "middle";
  const lines = wrap(g, s.text, w - pad * 2);
  const lh = s.size * 1.4; // Telugu has marks above and below the letters
  const left = s.align === "left" ? x + pad : s.align === "right" ? x + w - pad : x + w / 2;
  const top = y + Math.max(pad, (h - lines.length * lh) / 2);
  lines.forEach((l, i) => g.fillText(l, left, top + lh * (i + 0.5)));
  g.restore();
}

function drawStrip(g: Ctx, s: Extract<Source, { kind: "strip" }>) {
  const { x, y, w, h } = s.box;
  const edge = Math.min(18, w * 0.03);
  const pad = h * 0.22;
  g.fillStyle = palette.teal;
  g.fillRect(x, y, w, h);
  g.fillStyle = palette.gold;
  g.fillRect(x, y, edge, h);
  g.textAlign = "left";
  g.textBaseline = "middle";
  const room = w - edge - pad * 2;
  g.fillStyle = palette.white;
  const title = fitFont(g, s.title, room, 700, Math.round(h * (s.sub ? 0.36 : 0.46)), 14, SANS);
  g.fillText(title, x + edge + pad, y + h * (s.sub ? 0.36 : 0.52));
  if (!s.sub) return;
  g.fillStyle = "#f0bd4f";
  const sub = fitFont(g, s.sub, room, 600, Math.round(h * 0.22), 12, SANS);
  g.fillText(sub, x + edge + pad, y + h * 0.73);
}

/** `help` marks the places of things that have no picture yet; the live picture leaves them out. */
export function drawScene(g: Ctx, scene: Scene | null, pictureOf: PictureOf, help = false) {
  g.save();
  g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / H, 0, 0);
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  for (const s of scene?.sources ?? []) {
    if (s.hidden) continue;
    if (s.kind === "color") {
      g.fillStyle = palette[s.color];
      g.fillRect(s.box.x, s.box.y, s.box.w, s.box.h);
    } else if (s.kind === "text") drawText(g, s);
    else if (s.kind === "strip") drawStrip(g, s);
    else {
      const p = pictureOf(s);
      if (p?.w && p.h) {
        const [sx, sy, sw, sh, x, y, w, h] = place(p, s.box, s.fit);
        g.save();
        if (s.kind === "camera" && s.mirror) {
          g.translate(2 * x + w, 0);
          g.scale(-1, 1);
        }
        g.drawImage(p.image, sx, sy, sw, sh, x, y, w, h);
        g.restore();
      } else if (help) {
        const { x, y, w, h } = s.box;
        g.fillStyle = "#1d3334";
        g.fillRect(x, y, w, h);
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#dcefef";
        const words = fitFont(g, `${s.name}: ${s.kind === "camera" ? "off" : s.kind === "screen" ? "not shared" : "loading"}`, w * 0.9, 600, 52, 20, SANS);
        g.fillText(words, x + w / 2, y + h / 2);
      }
    }
  }
  g.restore();
}
