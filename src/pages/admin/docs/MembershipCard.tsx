import { useEffect, useRef, useState } from "react";
import { Download, FileDown } from "lucide-react";
import { btn, primary, secondary, cx } from "../ui";
import { CARD_MM, renderCard, renderCardSheet, type CardData } from "./card";
import { canvasesToPdf } from "./pdf";
import { download, fileSafe, toBlob } from "./canvas";

/** Front and back of a membership card, with downloads. Downloads open once the member is verified. */
export default function MembershipCard({ card, sample = false, layout = "stack" }: { card: CardData; sample?: boolean; layout?: "stack" | "side" }) {
  const front = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState<"" | "png" | "pdf">("");
  const [error, setError] = useState("");
  const key = JSON.stringify(card);

  useEffect(() => {
    let live = true;
    const d = JSON.parse(key) as CardData;
    // Drawn at full size; the page shrinks it to fit.
    Promise.all([renderCard(d, "front", 1, front.current!), renderCard(d, "back", 1, back.current!)]).catch((e) => live && setError(String(e)));
    return () => {
      live = false;
    };
  }, [key]);

  const verified = card.status === "verified";
  const canDownload = verified || sample;
  const name = `${card.memberNo}-${fileSafe(card.name)}`;

  async function png() {
    setBusy("png");
    try {
      download(await toBlob(await renderCardSheet(card)), `membership-card-${name}.png`);
    } finally {
      setBusy("");
    }
  }
  async function pdf() {
    setBusy("pdf");
    try {
      const pages = await Promise.all([renderCard(card, "front", 1), renderCard(card, "back", 1)]);
      download(await canvasesToPdf(pages, CARD_MM.w, CARD_MM.h, `Membership card ${card.memberNo}`), `membership-card-${name}.pdf`);
    } finally {
      setBusy("");
    }
  }

  const face = "block h-auto w-full shadow-[0_8px_24px_rgba(5,43,45,0.22)]";
  const round = { borderRadius: "3.4% / 5.4%" };
  return (
    <div>
      <div className={cx("grid gap-4", layout === "side" && "md:grid-cols-2")}>
        <figure>
          <canvas ref={front} className={face} style={round} aria-label={`Membership card front for ${card.name}`} />
          <figcaption className="mt-1.5 text-center text-xs text-muted">Front</figcaption>
        </figure>
        <figure>
          <canvas ref={back} className={face} style={round} aria-label="Membership card back" />
          <figcaption className="mt-1.5 text-center text-xs text-muted">Back</figcaption>
        </figure>
      </div>
      {error && <p className="mt-3 text-sm text-red-700">The card could not be drawn: {error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={png} disabled={!canDownload || !!busy} className={`${btn} ${primary}`}>
          <Download className="h-4 w-4" /> {busy === "png" ? "Preparing…" : "Download for WhatsApp (PNG)"}
        </button>
        <button type="button" onClick={pdf} disabled={!canDownload || !!busy} className={`${btn} ${secondary}`}>
          <FileDown className="h-4 w-4" /> {busy === "pdf" ? "Preparing…" : "Download for printing (PDF)"}
        </button>
      </div>
      {!canDownload && (
        <p className="mt-2 text-[13px] text-muted">The card can be downloaded once this member is verified. Until then it shows &ldquo;Not verified&rdquo; across it.</p>
      )}
      {sample && <p className="mt-2 text-[13px] text-muted">This is a sample. Pick a member to see their own card.</p>}
    </div>
  );
}
