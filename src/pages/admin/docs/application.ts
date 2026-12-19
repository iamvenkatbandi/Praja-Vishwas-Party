import type { AppSubmission, LetterheadDetails } from "@/lib/types";
import { SANS, SERIF, colors as c, ensureFonts, loadImage, wrap } from "./canvas";
import { A4, LEFT, RIGHT, WIDTH, frame, paginate, type Group, type Line } from "./letterhead";

/*
 * An application sent through a control-room form, laid out on the party letterhead (A4, 300 dpi).
 * Each question is a block: the question in teal, the answer under it, a thin rule after.
 * Drawn on canvas like the letters, so Telugu answers are shaped correctly in the PDF.
 */

const Q = `600 36px ${SANS}`;
const A = `400 44px ${SANS}`;

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function fmtAnswer(a: AppSubmission["answers"][number]) {
  if (Array.isArray(a.value)) return a.value.length ? a.value.map((v) => `• ${v}`).join("\n") : "";
  if (a.type === "date" && /^\d{4}-\d{2}-\d{2}$/.test(a.value))
    return new Date(`${a.value}T00:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return a.value;
}

function flow(ctx: CanvasRenderingContext2D, s: AppSubmission): Group[] {
  const groups: Group[] = [];
  const lines = (text: string, font: string, lh: number, color?: string, center = false): Line[] => {
    ctx.font = font;
    return wrap(ctx, text, WIDTH).map((t) => ({ text: t, font, lh, color, center }));
  };
  groups.push({ gap: 0, lines: lines("APPLICATION FORM", `600 34px ${SANS}`, 56, c.gold600, true) });
  groups.push({ gap: 0, lines: lines(s.formTitle, `700 60px ${SERIF}`, 88, c.teal900, true) });
  groups.push({
    gap: 40,
    lines: [
      { text: `Application no: ${s.refNo}`, right: `Received: ${when(s.createdAt)}`, font: `600 36px ${SANS}`, lh: 64, color: c.teal900 },
      { text: "", font: A, lh: 40, paint: (g, y) => { g.fillStyle = c.gold500; g.fillRect(LEFT, y + 16, WIDTH, 6); } },
    ],
  });
  s.answers.forEach((a, i) => {
    const q = lines(`${i + 1}. ${a.label}`, Q, 54, c.teal800);
    const ans = fmtAnswer(a);
    const al = ans ? lines(ans, A, 66) : [{ text: "Not answered", font: A, lh: 66, color: c.muted }];
    const rule: Line = { text: "", font: A, lh: 30, paint: (g, y) => { g.fillStyle = c.line; g.fillRect(LEFT, y + 18, WIDTH, 3); } };
    if (al.length <= 6) {
      groups.push({ gap: 28, keep: true, lines: [...q, ...al, rule] });
    } else {
      // A long answer may run on to the next page; its question stays with its first lines.
      groups.push({ gap: 28, keep: true, lines: [...q, ...al.slice(0, 3)] });
      al.slice(3).forEach((l) => groups.push({ gap: 0, lines: [l] }));
      groups.push({ gap: 0, lines: [rule] });
    }
  });
  groups.push({
    gap: 60,
    keep: true,
    lines: [
      ...lines("Declaration", `600 36px ${SANS}`, 56, c.teal900),
      ...lines(`The applicant confirmed that these details are true and agreed to their use for reviewing this application, on ${when(s.consentAt)}.`, `400 38px ${SANS}`, 58, c.muted),
    ],
  });
  return groups;
}

/** Draws the application. Returns one canvas per page. scale 1 = 300 dots per inch. */
export async function renderApplication(s: AppSubmission, details: LetterheadDetails, scale = 1) {
  await ensureFonts();
  const mark = await loadImage("/brand/mark.png");
  const measure = document.createElement("canvas").getContext("2d")!;
  const pages = paginate(flow(measure, s));
  return pages.map((placed, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(A4.w * scale);
    canvas.height = Math.round(A4.h * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    frame(ctx, mark, details, i + 1, pages.length, s.refNo);
    for (const { line, y } of placed) {
      if (line.paint) {
        line.paint(ctx, y);
        continue;
      }
      ctx.font = line.font;
      ctx.fillStyle = line.color || c.ink;
      const base = y + line.lh * 0.72;
      if (line.center) {
        ctx.textAlign = "center";
        ctx.fillText(line.text, A4.w / 2, base);
      } else {
        ctx.textAlign = "left";
        ctx.fillText(line.text, LEFT, base);
        if (line.right) {
          ctx.textAlign = "right";
          ctx.fillText(line.right, RIGHT, base);
        }
      }
      ctx.textAlign = "left";
    }
    return canvas;
  });
}
