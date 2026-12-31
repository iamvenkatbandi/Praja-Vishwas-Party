import qrcode from "qrcode-generator";
import type { Bi } from "@/lib/courses";
import { SANS, SERIF, TELUGU_SANS, TELUGU_SERIF, WORDMARK, colors as c, download, ensureFonts, fileSafe, fitFont, fmtLongDate, loadImage, markSilhouette, roundRect, toBlob } from "./canvas";
import { canvasesToPdf } from "./pdf";

/*
 * The certificate of a finished course, A4 on its side (design A, classic).
 * The same drawing is the picture on screen, the JPG and the PDF. The QR code opens the website's check page.
 */

const W = 1600;
const H = 1131;
const GOLD_INK = "#a8730a";

export interface CertificateData {
  no: string;
  name: string;
  memberNo: string;
  title: Bi;
  lessons: number;
  issuedAt: string;
  sample?: boolean;
}

/** The address the QR code opens. */
const checkUrl = (no: string) => `${window.location.origin}/certificate/${encodeURIComponent(no)}`;

/** A quarter circle with sun rays, in each corner of the frame. */
function corner(ctx: CanvasRenderingContext2D, x: number, y: number, turn: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((turn * Math.PI) / 2);
  for (const [r, color] of [[130, c.teal800], [98, c.gold500], [86, c.teal800]] as const) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, 0, Math.PI / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.strokeStyle = c.gold500;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (const deg of [15, 33, 51, 69]) {
    const a = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(22 * Math.cos(a), 22 * Math.sin(a));
    ctx.lineTo(72 * Math.cos(a), 72 * Math.sin(a));
    ctx.stroke();
  }
  ctx.restore();
}

function qr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = c.teal800;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, size, size, 10);
  ctx.fill();
  ctx.stroke();
  const pad = 11;
  const cell = (size - pad * 2) / n;
  ctx.fillStyle = c.teal950;
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (code.isDark(r, k)) ctx.fillRect(x + pad + k * cell, y + pad + r * cell, cell + 0.4, cell + 0.4);
}

function draw(ctx: CanvasRenderingContext2D, d: CertificateData, mark: HTMLImageElement) {
  const mid = W / 2;
  const text = (words: string, y: number, font: string, color: string, x = mid) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(words, x, y);
  };
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, W, H);

  // The party mark behind the words, paler towards its edge.
  const back = document.createElement("canvas");
  back.width = back.height = 640;
  const b = back.getContext("2d")!;
  b.drawImage(markSilhouette(mark, c.teal700), 0, 0, 640, 640);
  b.globalCompositeOperation = "destination-in";
  const fade = b.createRadialGradient(320, 320, 0, 320, 320, 320);
  fade.addColorStop(0.62, "#000");
  fade.addColorStop(1, "transparent");
  b.fillStyle = fade;
  b.fillRect(0, 0, 640, 640);
  ctx.globalAlpha = 0.06;
  ctx.drawImage(back, 480, 280);
  ctx.globalAlpha = 1;

  // Frame.
  ctx.strokeStyle = c.teal800;
  ctx.lineWidth = 10;
  ctx.strokeRect(31, 31, W - 62, H - 62);
  ctx.strokeStyle = c.gold500;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  corner(ctx, 26, 26, 0);
  corner(ctx, W - 26, 26, 1);
  corner(ctx, W - 26, H - 26, 2);
  corner(ctx, 26, H - 26, 3);

  ctx.save();
  roundRect(ctx, mid - 56, 70, 112, 112, 20);
  ctx.clip();
  ctx.drawImage(mark, mid - 56, 70, 112, 112);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.letterSpacing = "1.5px";
  text("PRAJA VISHWAS PARTY", 232, `700 38px ${WORDMARK}`, c.teal800);
  ctx.letterSpacing = "0px";
  text("ప్రజా విశ్వాస్ పార్టీ", 266, `600 25px ${TELUGU_SERIF}`, GOLD_INK);
  text("Certificate of Completion", 346, `600 58px ${SERIF}`, c.teal900);
  text("కోర్సు పూర్తి ధ్రువపత్రం", 386, `600 28px ${TELUGU_SERIF}`, c.teal700);
  text("This certificate is given to  ·  వీరికి ఈ ధ్రువపత్రం ప్రదానం చేయబడింది", 441, `400 20px ${SANS}`, c.ink);

  ctx.fillStyle = GOLD_INK;
  const name = fitFont(ctx, d.name, 1150, 700, 64, 34, SERIF);
  ctx.fillText(name, mid, 516);
  const half = Math.min(620, Math.max(250, ctx.measureText(name).width / 2 + 60));
  ctx.fillStyle = c.gold500;
  ctx.fillRect(mid - half, 541, half * 2, 2);

  text("who listened to every lesson in full and passed the final test of", 581, `400 21px ${SANS}`, c.ink);
  ctx.fillStyle = c.teal800;
  ctx.fillText(fitFont(ctx, d.title.en, 1250, 700, 42, 24, SERIF), mid, 634);
  ctx.fillText(fitFont(ctx, d.title.te, 1250, 600, 27, 18, TELUGU_SERIF), mid, 670);
  text("అన్ని పాఠాలను పూర్తిగా విని, చివరి పరీక్షలో ఉత్తీర్ణులయ్యారు", 708, `400 18px ${TELUGU_SANS}`, c.muted);

  // Two lines to sign by hand.
  for (const [x, en, te] of [[270, "Head, Training Team", "అధిపతి, శిక్షణ బృందం"], [W - 270, "Party President", "పార్టీ అధ్యక్షులు"]] as const) {
    ctx.fillStyle = c.teal800;
    ctx.fillRect(x - 150, 981, 300, 2);
    text(en, 1010, `600 18px ${SANS}`, c.ink, x);
    text(te, 1032, `400 16px ${TELUGU_SANS}`, c.muted, x);
  }

  qr(ctx, checkUrl(d.no), 592, 901, 134);
  ctx.textAlign = "left";
  const facts = [["Certificate no.", d.no], ["Member no.", d.memberNo], ["Lessons finished", `${d.lessons} of ${d.lessons}`], ["Date", fmtLongDate(d.issuedAt)]];
  facts.forEach(([label, value], i) => {
    const y = 934 + i * 25.7;
    text(label, y, `400 16px ${SANS}`, c.muted, 746);
    const w = ctx.measureText(label).width;
    text(value, y, `700 16px ${SANS}`, c.ink, 746 + w + 10);
  });
  ctx.textAlign = "center";
  text("A party training certificate. It is not an academic degree, and it does not promise a post or a ticket. Scan the code to check it.", 1067, `400 14.5px ${SANS}`, c.muted);

  if (d.sample) {
    ctx.save();
    ctx.translate(1332, 212);
    ctx.rotate(-0.14);
    ctx.strokeStyle = "#b3402a";
    ctx.lineWidth = 3;
    roundRect(ctx, -78, -23, 156, 46, 8);
    ctx.stroke();
    ctx.letterSpacing = "4px";
    text("SAMPLE", 8, `800 22px ${SANS}`, "#b3402a", 2);
    ctx.letterSpacing = "0px";
    ctx.restore();
  }
  ctx.textAlign = "left";
}

/** Draws the certificate. scale 1 is for the screen, 2 for a file. */
export async function renderCertificate(d: CertificateData, scale = 1) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  draw(ctx, d, mark);
  return canvas;
}

export async function downloadCertificate(d: CertificateData, format: "pdf" | "jpg") {
  const canvas = await renderCertificate(d, 2);
  const file = `${fileSafe(`${d.no} ${d.title.en}`)}.${format}`;
  download(format === "pdf" ? await canvasesToPdf([canvas], 297, 210, `${d.no} ${d.title.en}`) : await toBlob(canvas, "image/jpeg", 0.92), file);
}
