import { SANS, SERIF, TELUGU_SANS, TELUGU_SERIF, colors as c, ensureFonts, fitFont, fmtLongDate, loadImage, markSilhouette, roundRect, wrap } from "./canvas";

/*
 * The membership card, drawn at the size of a bank card (85.6 × 54 mm) at 300 dots per inch.
 * The same drawing is the preview on screen, the PNG for WhatsApp and the PDF for printing.
 */

export const CARD_W = 1012;
export const CARD_H = 638;
export const CARD_MM = { w: 85.6, h: 54 };
export const SITE = "praja-vishwas-party.vercel.app";

export interface CardData {
  name: string;
  memberNo: string;
  district: string;
  state: string; // AP, TG or OTHER
  joined: string; // ISO date
  kind: string[];
  status: string;
}

const stateNames: Record<string, string> = { AP: "Andhra Pradesh", TG: "Telangana", OTHER: "Other" };

const kindLabel = (k: string[]) =>
  k.includes("founder") ? { en: "FOUNDING MEMBER", te: "వ్యవస్థాపక సభ్యులు" } : k.includes("member") ? { en: "MEMBER", te: "సభ్యులు" } : { en: "VOLUNTEER", te: "వాలంటీర్" };

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: "left" | "right" = "left") {
  ctx.letterSpacing = `${spacing}px`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = "0px";
  ctx.textAlign = "left";
}

function drawFront(ctx: CanvasRenderingContext2D, d: CardData, mark: HTMLImageElement) {
  const W = CARD_W;
  const H = CARD_H;
  // Background: deep teal with the party mark faded in on the right.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, c.teal700);
  bg.addColorStop(1, c.teal950);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.drawImage(markSilhouette(mark, "#ffffff"), W - 390, 170, 420, 420);
  ctx.restore();

  // Header: mark, name in English and Telugu, "proposed party", card title.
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
  ctx.font = `700 40px ${SERIF}`;
  spaced(ctx, "PRAJA VISHWAS PARTY", 166, 80, 1.5);
  ctx.fillStyle = c.gold400;
  ctx.font = `600 29px ${TELUGU_SERIF}`;
  ctx.fillText("ప్రజా విశ్వాస్ పార్టీ", 166, 126);

  // "Proposed party" pill, top right.
  ctx.font = `700 15px ${SANS}`;
  ctx.letterSpacing = "2px";
  const pill = "PROPOSED PARTY";
  const pw = ctx.measureText(pill).width + 30;
  ctx.letterSpacing = "0px";
  ctx.strokeStyle = c.gold400;
  ctx.lineWidth = 2;
  roundRect(ctx, W - 40 - pw, 40, pw, 34, 17);
  ctx.stroke();
  ctx.fillStyle = c.gold400;
  ctx.textAlign = "center";
  ctx.letterSpacing = "2px";
  ctx.fillText(pill, W - 40 - pw / 2, 63);
  ctx.letterSpacing = "0px";
  ctx.textAlign = "left";

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `600 16px ${SANS}`;
  spaced(ctx, "MEMBERSHIP CARD", W - 40, 106, 3, "right");
  ctx.font = `500 17px ${TELUGU_SANS}`;
  ctx.textAlign = "right";
  ctx.fillText("సభ్యత్వ కార్డు", W - 40, 132);
  ctx.textAlign = "left";

  // Gold rule under the header.
  ctx.fillStyle = c.gold500;
  ctx.fillRect(40, 162, W - 80, 3);

  // Initials in a gold ring.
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
  ctx.fillStyle = "#fff";
  ctx.font = `700 58px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials(d.name), ax, ay + 3);
  ctx.textBaseline = "alphabetic";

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

  // Name and number.
  const x = 240;
  const right = W - 40;
  ctx.fillStyle = c.gold400;
  ctx.font = `600 15px ${SANS}`;
  spaced(ctx, "NAME", x, 222, 2.5);
  ctx.font = `500 15px ${TELUGU_SANS}`;
  ctx.fillText("పేరు", x + 62, 222);
  ctx.fillStyle = "#fff";
  ctx.fillText(fitFont(ctx, d.name, right - x, 700, 44, 32, SANS), x, 270);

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
    ["DISTRICT", "జిల్లా", d.district || "—", 300],
    ["STATE", "రాష్ట్రం", stateNames[d.state] ?? d.state, 200],
    ["MEMBER SINCE", "తేదీ", fmtLongDate(d.joined, "short"), right - x - 300 - 200 - 40],
  ];
  let cx = x;
  for (const [label, te, value, w] of cols) {
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = `600 13px ${SANS}`;
    spaced(ctx, label, cx, 412, 2);
    ctx.letterSpacing = "2px";
    const lw = ctx.measureText(label).width;
    ctx.letterSpacing = "0px";
    ctx.font = `500 13px ${TELUGU_SANS}`;
    ctx.fillText(te, cx + lw + 8, 412);
    ctx.fillStyle = "#fff";
    ctx.fillText(fitFont(ctx, value, w - 12, 600, 23, 16, SANS), cx, 446);
    cx += w + 20;
  }

  // Flag stripes at the foot: a white line over the gold band.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, H - 110, W, 6);
  ctx.fillStyle = c.gold500;
  ctx.fillRect(0, H - 104, W, 104);
  ctx.fillStyle = c.teal950;
  ctx.font = `700 21px ${SANS}`;
  const free = "Membership is free  ·  ";
  ctx.fillText(free, 40, H - 60);
  const fw = ctx.measureText(free).width;
  ctx.font = `600 20px ${TELUGU_SANS}`;
  ctx.fillText("సభ్యత్వం ఉచితం", 40 + fw, H - 60);
  ctx.font = `700 21px ${SANS}`;
  ctx.textAlign = "right";
  ctx.fillText(SITE, W - 40, H - 60);
  ctx.textAlign = "left";
  ctx.font = `500 16px ${SANS}`;
  ctx.fillStyle = "rgba(5,43,45,0.8)";
  ctx.fillText("Proposed party · Registration pending with the Election Commission of India", 40, H - 28);

  if (d.status !== "verified") watermark(ctx, "NOT VERIFIED · PREVIEW ONLY");
}

function drawBack(ctx: CanvasRenderingContext2D, d: CardData, mark: HTMLImageElement) {
  const W = CARD_W;
  const H = CARD_H;
  ctx.fillStyle = "#fbfaf6";
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.drawImage(markSilhouette(mark, c.teal700), W / 2 - 230, 120, 460, 460);
  ctx.restore();

  // Teal band with the name.
  ctx.fillStyle = c.teal800;
  ctx.fillRect(0, 0, W, 104);
  ctx.save();
  roundRect(ctx, 40, 20, 64, 64, 10);
  ctx.clip();
  ctx.drawImage(mark, 40, 20, 64, 64);
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = `700 30px ${SERIF}`;
  spaced(ctx, "PRAJA VISHWAS PARTY", 124, 54, 1);
  ctx.fillStyle = c.gold400;
  ctx.font = `600 21px ${TELUGU_SERIF}`;
  ctx.fillText("ప్రజా విశ్వాస్ పార్టీ", 124, 86);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = `600 16px ${SANS}`;
  spaced(ctx, d.memberNo, W - 40, 60, 2, "right");

  // What the card means, in English and Telugu.
  const x = 40;
  const w = W - 80;
  let y = 150;
  ctx.fillStyle = c.ink;
  ctx.font = `500 20px ${SANS}`;
  for (const line of wrap(ctx, "This card shows that the person named on the front is a member of Praja Vishwas Party (proposed). Membership is free. The party never asks for money for membership or for this card.", w)) {
    ctx.fillText(line, x, y);
    y += 29;
  }
  y += 10;
  ctx.font = `500 19px ${TELUGU_SANS}`;
  for (const line of wrap(ctx, "ముందు వైపు పేరు ఉన్న వ్యక్తి ప్రజా విశ్వాస్ పార్టీ (ప్రతిపాదిత) సభ్యులు. సభ్యత్వం ఉచితం. సభ్యత్వానికి గానీ ఈ కార్డుకు గానీ పార్టీ ఎప్పుడూ డబ్బు అడగదు.", w)) {
    ctx.fillText(line, x, y);
    y += 33;
  }
  y += 12;
  ctx.fillStyle = c.muted;
  ctx.font = `500 17px ${SANS}`;
  for (const line of wrap(ctx, `If you find this card, please return it to the party, or write to us at ${SITE}/en/contact.`, w)) {
    ctx.fillText(line, x, y);
    y += 26;
  }

  // Signature line.
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W - 320, H - 128);
  ctx.lineTo(W - 40, H - 128);
  ctx.stroke();
  ctx.fillStyle = c.muted;
  ctx.font = `600 14px ${SANS}`;
  spaced(ctx, "MEMBER'S SIGNATURE", W - 40, H - 104, 2, "right");

  ctx.fillStyle = c.gold500;
  ctx.fillRect(0, H - 64, W, 64);
  ctx.fillStyle = c.teal950;
  ctx.font = `600 18px ${SANS}`;
  ctx.fillText("Proposed party · Registration pending with the ECI", 40, H - 25);
  ctx.font = `700 18px ${SANS}`;
  ctx.textAlign = "right";
  ctx.fillText(SITE, W - 40, H - 25);
  ctx.textAlign = "left";

  if (d.status !== "verified") watermark(ctx, "NOT VERIFIED · PREVIEW ONLY", "rgba(15,35,36,0.12)");
}

function watermark(ctx: CanvasRenderingContext2D, text: string, color = "rgba(255,255,255,0.2)") {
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

/** Draws one side of the card on a new canvas. scale 1 = 300 dots per inch. */
export async function renderCard(d: CardData, side: "front" | "back", scale = 1, target?: HTMLCanvasElement) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const canvas = target ?? document.createElement("canvas");
  canvas.width = Math.round(CARD_W * scale);
  canvas.height = Math.round(CARD_H * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (side === "front") drawFront(ctx, d, mark);
  else drawBack(ctx, d, mark);
  return canvas;
}

/** Front above back, with rounded corners, on a light background: one picture to send on WhatsApp. */
export async function renderCardSheet(d: CardData) {
  const [front, back] = await Promise.all([renderCard(d, "front"), renderCard(d, "back")]);
  const pad = 48;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W + pad * 2;
  canvas.height = CARD_H * 2 + pad * 3;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#eef3f3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  [front, back].forEach((img, i) => {
    const y = pad + i * (CARD_H + pad);
    ctx.save();
    ctx.shadowColor = "rgba(5,43,45,0.25)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, pad, y, CARD_W, CARD_H, 34);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, pad, y, CARD_W, CARD_H, 34);
    ctx.clip();
    ctx.drawImage(img, pad, y);
    ctx.restore();
  });
  return canvas;
}
