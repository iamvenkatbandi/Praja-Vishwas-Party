import qrcode from "qrcode-generator";
import { SANS, SERIF, TELUGU_SANS, TELUGU_SERIF, WORDMARK, colors as c, ensureFonts, fitFont, fmtLongDate, loadImage, markSilhouette, roundRect } from "./canvas";

/*
 * The membership card (one side), drawn at the size of a bank card (85.6 × 54 mm) at 300 dots per inch.
 * The same drawing is the preview on screen, the PNG for WhatsApp and the PDF for printing.
 * The QR code opens the website's check page for this membership number.
 */

export const CARD_W = 1012;
export const CARD_H = 638;
export const CARD_MM = { w: 85.6, h: 54 };

export interface CardData {
  name: string;
  memberNo: string;
  district: string;
  state: string; // AP, TG or OTHER
  joined: string; // ISO date
  kind: string[];
  status: string;
  /** The checked photo. Without one the card shows the initials. */
  photoId?: string;
}

const stateNames: Record<string, string> = { AP: "Andhra Pradesh", TG: "Telangana", OTHER: "Other" };

const kindLabel = (k: string[]) =>
  k.includes("founder") ? { en: "FOUNDING MEMBER", te: "వ్యవస్థాపక సభ్యులు" } : k.includes("member") ? { en: "MEMBER", te: "సభ్యులు" } : { en: "VOLUNTEER", te: "వాలంటీర్" };

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

/** The address the QR code opens: the website's page that checks a membership number. */
export function verifyUrl(memberNo: string) {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://praja-vishwas-party.vercel.app";
  return `${origin}/verify/${encodeURIComponent(memberNo)}`;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: "left" | "right" = "left") {
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = "0px";
  ctx.textAlign = "left";
}

/** A QR code on a white rounded tile. */
function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  ctx.fillStyle = "#fff";
  roundRect(ctx, x, y, size, size, 18);
  ctx.fill();
  const pad = 14;
  const cell = (size - pad * 2) / n;
  ctx.fillStyle = c.teal950;
  for (let r = 0; r < n; r++)
    for (let col = 0; col < n; col++)
      if (qr.isDark(r, col)) ctx.fillRect(x + pad + col * cell, y + pad + r * cell, Math.ceil(cell * 100) / 100 + 0.4, Math.ceil(cell * 100) / 100 + 0.4);
}

function drawCard(ctx: CanvasRenderingContext2D, d: CardData, mark: HTMLImageElement, photo?: HTMLImageElement) {
  const W = CARD_W;
  const H = CARD_H;
  // Background: deep teal with the party mark faded in.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, c.teal700);
  bg.addColorStop(1, c.teal950);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.drawImage(markSilhouette(mark, "#ffffff"), W / 2 - 140, 140, 420, 420);
  ctx.restore();

  // Header: mark, party name in English and Telugu, card title.
  ctx.save();
  roundRect(ctx, 40, 34, 104, 104, 16);
  ctx.clip();
  ctx.drawImage(mark, 40, 34, 104, 104);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2;
  roundRect(ctx, 40, 34, 104, 104, 16);
  ctx.stroke();

  ctx.fillStyle = "#fff";
  ctx.font = `700 40px ${WORDMARK}`;
  spaced(ctx, "PRAJA VISHWAS PARTY", 166, 80, 1.5);
  ctx.fillStyle = c.gold400;
  ctx.font = `600 29px ${TELUGU_SERIF}`;
  ctx.fillText("ప్రజా విశ్వాస్ పార్టీ", 166, 126);

  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `600 16px ${SANS}`;
  spaced(ctx, "MEMBERSHIP CARD", W - 40, 78, 3, "right");
  ctx.font = `500 17px ${TELUGU_SANS}`;
  ctx.textAlign = "right";
  ctx.fillText("సభ్యత్వ కార్డు", W - 40, 106);
  ctx.textAlign = "left";

  // Gold rule under the header.
  ctx.fillStyle = c.gold500;
  ctx.fillRect(40, 162, W - 80, 3);

  // Photo, or initials, in a gold ring.
  const ax = 122;
  const ay = 292;
  ctx.beginPath();
  ctx.arc(ax, ay, 76, 0, Math.PI * 2);
  ctx.fillStyle = c.gold500;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax, ay, 69, 0, Math.PI * 2);
  ctx.fillStyle = c.teal600;
  ctx.fill();
  ctx.textAlign = "center";
  if (photo) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(photo, ax - 69, ay - 69, 138, 138);
    ctx.restore();
  } else {
    ctx.fillStyle = "#fff";
    ctx.font = `700 58px ${SERIF}`;
    ctx.textBaseline = "middle";
    ctx.fillText(initials(d.name), ax, ay + 3);
    ctx.textBaseline = "alphabetic";
  }

  // Member type under the picture.
  const k = kindLabel(d.kind);
  ctx.font = `700 14px ${SANS}`;
  ctx.letterSpacing = "1.5px";
  const kw = Math.min(196, ctx.measureText(k.en).width + 26);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(ctx, ax - kw / 2, 392, kw, 32, 16);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.letterSpacing = "1.5px";
  ctx.fillText(k.en, ax, 413);
  ctx.letterSpacing = "0px";
  ctx.font = `500 15px ${TELUGU_SANS}`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(k.te, ax, 450);
  ctx.textAlign = "left";

  // QR code, top right of the body.
  const qrSize = 190;
  const qrX = W - 40 - qrSize;
  const qrY = 188;
  drawQr(ctx, verifyUrl(d.memberNo), qrX, qrY, qrSize);

  // Name and number.
  const x = 240;
  const right = qrX - 24;
  ctx.fillStyle = c.gold400;
  ctx.font = `600 15px ${SANS}`;
  spaced(ctx, "NAME", x, 222, 2.5);
  ctx.font = `500 15px ${TELUGU_SANS}`;
  ctx.fillText("పేరు", x + 62, 222);
  ctx.fillStyle = "#fff";
  ctx.fillText(fitFont(ctx, d.name, right - x, 700, 44, 28, SANS), x, 270);

  ctx.fillStyle = c.gold400;
  ctx.font = `600 15px ${SANS}`;
  spaced(ctx, "MEMBERSHIP NO.", x, 318, 2.5);
  ctx.font = `500 15px ${TELUGU_SANS}`;
  ctx.fillText("సభ్యత్వ నంబర్", x + 168, 318);
  ctx.fillStyle = "#fff";
  ctx.font = `700 36px ${SANS}`;
  spaced(ctx, d.memberNo, x, 360, 2);

  // District, state, member since.
  const cols: [string, string, string, number][] = [
    ["DISTRICT", "జిల్లా", d.district || "—", 290],
    ["STATE", "రాష్ట్రం", stateNames[d.state] ?? d.state, 200],
    ["MEMBER SINCE", "తేదీ", fmtLongDate(d.joined, "short"), W - 40 - x - 290 - 200 - 40],
  ];
  let cx = x;
  for (const [label, te, value, w] of cols) {
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `600 13px ${SANS}`;
    spaced(ctx, label, cx, 424, 2);
    ctx.letterSpacing = "2px";
    const lw = ctx.measureText(label).width;
    ctx.letterSpacing = "0px";
    ctx.font = `500 13px ${TELUGU_SANS}`;
    ctx.fillText(te, cx + lw + 8, 424);
    ctx.fillStyle = "#fff";
    ctx.fillText(fitFont(ctx, value, w - 12, 600, 23, 16, SANS), cx, 458);
    cx += w + 20;
  }

  // Flag stripes at the foot: a white line over a plain gold band.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, H - 90, W, 6);
  ctx.fillStyle = c.gold500;
  ctx.fillRect(0, H - 84, W, 84);

  if (d.status !== "verified") watermark(ctx, "NOT VERIFIED · PREVIEW ONLY");
}

function watermark(ctx: CanvasRenderingContext2D, text: string, color = "rgba(255,255,255,0.22)") {
  ctx.save();
  ctx.translate(CARD_W / 2, CARD_H / 2);
  ctx.rotate(-0.33);
  ctx.fillStyle = color;
  ctx.font = `800 64px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Draws the card on a canvas. scale 1 = 300 dots per inch. */
export async function renderCard(d: CardData, scale = 1) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const photo = d.photoId ? await loadImage(`/api/admin/photos/${d.photoId}`) : undefined;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(CARD_W * scale);
  canvas.height = Math.round(CARD_H * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  drawCard(ctx, d, mark, photo);
  return canvas;
}

/** The card with rounded corners on a light background: one picture to send on WhatsApp. */
export async function renderCardImage(d: CardData) {
  const card = await renderCard(d);
  const pad = 48;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W + pad * 2;
  canvas.height = CARD_H + pad * 2;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#eef3f3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.shadowColor = "rgba(5,43,45,0.25)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, pad, pad, CARD_W, CARD_H, 34);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, pad, pad, CARD_W, CARD_H, 34);
  ctx.clip();
  ctx.drawImage(card, pad, pad);
  ctx.restore();
  return canvas;
}
