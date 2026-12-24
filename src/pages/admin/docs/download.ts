import type { LetterheadDetails } from "@/lib/types";
import { A4, renderLetter, type LetterText } from "./letterhead";
import { canvasesToPdf } from "./pdf";
import { download, fileSafe, toBlob } from "./canvas";
import type { Lang } from "./letter-lang";

export type Format = "pdf" | "jpg";
export const formatNames: Record<Format, string> = { pdf: "PDF", jpg: "JPG" };

/** Downloads a letter as one PDF, or as one JPG picture per page. */
export async function downloadLetter(l: LetterText, details: LetterheadDetails, name: string, lang: Lang = "en", format: Format = "pdf") {
  const pages = await renderLetter(l, details, 1, [], lang);
  const file = lang === "te" ? `${name} Telugu` : name;
  if (format === "pdf") {
    download(await canvasesToPdf(pages, A4.mmW, A4.mmH, file), `${fileSafe(file)}.pdf`);
    return;
  }
  for (const [i, page] of pages.entries()) {
    download(await toBlob(page, "image/jpeg", 0.92), `${fileSafe(pages.length > 1 ? `${file} page ${i + 1}` : file)}.jpg`);
    // Browsers may drop downloads that start at the same moment.
    if (i < pages.length - 1) await new Promise((r) => setTimeout(r, 400));
  }
}

export const formats: Format[] = ["pdf", "jpg"];
