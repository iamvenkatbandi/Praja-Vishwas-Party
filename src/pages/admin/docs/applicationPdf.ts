import type { AppSubmission, LetterheadDetails } from "@/lib/types";
import { renderApplication } from "./application";
import { canvasesToPdf } from "./pdf";
import { A4 } from "./letterhead";
import { download, fileSafe } from "./canvas";

/** Puts every application into one PDF, one after another, each starting on a new page. */
export async function pdfOfAll(list: AppSubmission[], details: LetterheadDetails, name: string) {
  const pages: HTMLCanvasElement[] = [];
  for (const s of list) pages.push(...(await renderApplication(s, details, 1)));
  download(await canvasesToPdf(pages, A4.mmW, A4.mmH, name), `${fileSafe(name)}.pdf`);
}
