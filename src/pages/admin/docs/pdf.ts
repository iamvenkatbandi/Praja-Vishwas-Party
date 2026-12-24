import { toBlob } from "./canvas";

/*
 * A tiny PDF writer: one JPEG picture per page, at the page's exact size.
 * Enough for letterheads and cards, with no extra library to download.
 */

const enc = new TextEncoder();

export interface PageImage {
  w: number;
  h: number;
  bytes: Uint8Array;
}

/** One drawn page as a small picture. Long PDFs turn each page into this at once, so big canvases do not pile up in memory. */
export async function pageImage(c: HTMLCanvasElement): Promise<PageImage> {
  return { w: c.width, h: c.height, bytes: new Uint8Array(await (await toBlob(c, "image/jpeg", 0.92)).arrayBuffer()) };
}

/** Makes a PDF with one page per canvas. Sizes are in millimetres. */
export async function canvasesToPdf(pages: HTMLCanvasElement[], widthMm: number, heightMm: number, title = "") {
  return imagesToPdf(await Promise.all(pages.map(pageImage)), widthMm, heightMm, title);
}

export function imagesToPdf(jpegs: PageImage[], widthMm: number, heightMm: number, title = "") {
  const pt = (mm: number) => +(mm * 72 / 25.4).toFixed(2);
  const W = pt(widthMm);
  const H = pt(heightMm);

  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (x: string | Uint8Array) => {
    const b = typeof x === "string" ? enc.encode(x) : x;
    parts.push(b);
    length += b.length;
  };
  const obj = (n: number, body: () => void) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    body();
    push("\nendobj\n");
  };

  // Objects: 1 catalog, 2 pages, 3 info, then for each page: page, contents, image.
  const pageIds = jpegs.map((_, i) => 4 + i * 3);
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => push(`<< /Type /Pages /Count ${jpegs.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`));
  const esc = (s: string) => s.replace(/[^\x20-\x7e]/g, "").replace(/([\\()])/g, "\\$1");
  obj(3, () => push(`<< /Producer (Praja Vishwas Party control room) /Title (${esc(title)}) >>`));
  jpegs.forEach((img, i) => {
    const [page, contents, image] = [pageIds[i], pageIds[i] + 1, pageIds[i] + 2];
    obj(page, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${contents} 0 R >>`));
    const draw = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(contents, () => push(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    obj(image, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`);
      push(img.bytes);
      push("\nendstream");
    });
  });
  const count = 4 + jpegs.length * 3;
  const xref = length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
