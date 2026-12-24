import type { AppSubmission, LetterheadDetails } from "@/lib/types";
import { renderApplication } from "./application";
import { imagesToPdf, pageImage, type PageImage } from "./pdf";
import { A4 } from "./letterhead";
import { download, fileSafe } from "./canvas";

/** Puts every application into one PDF, one after another, each starting on a new page. */
export async function pdfOfAll(list: AppSubmission[], details: LetterheadDetails, name: string) {
  const pages: PageImage[] = [];
  for (const s of list) {
    for (const c of await renderApplication(s, details, 1)) {
      pages.push(await pageImage(c));
      c.width = c.height = 0; // gives the memory back straight away
    }
  }
  download(imagesToPdf(pages, A4.mmW, A4.mmH, name), `${fileSafe(name)}.pdf`);
}
