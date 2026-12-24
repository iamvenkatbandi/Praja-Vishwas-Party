import { useEffect, useMemo, useState } from "react";
import { AudioLines, Film, Upload as UploadIcon, X } from "lucide-react";
import type { Media, ProofKind } from "@/content/factcheck";
import { accepts, clock, fileTypes, openUpload, pieceOf, type Upload } from "./docs/upload";
import type { Original } from "./docs/original";
import { cx, input } from "./ui";

/** A box to choose or drop a file. Once chosen it shows the file and, for video and audio, which part is used. */
export default function FactUpload({ label, media, kind, value, onChange }: { label: string; /** Set for the item that was checked: only files that suit it are taken. */ media?: Media; kind: ProofKind; value: Upload | null; onChange: (u: Upload | null) => void }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const original = value?.original;
  const picture = original?.kind === "image" ? original.blob : null;
  const thumb = useMemo(() => (picture ? URL.createObjectURL(picture) : ""), [picture]);
  useEffect(() => () => URL.revokeObjectURL(thumb), [thumb]);
  const bad = value && pieceOf(value, kind);

  const choose = async (file?: File) => {
    if (!file || opening) return;
    setOpening(true);
    const r = await openUpload(file, media);
    setOpening(false);
    setError(typeof r === "string" ? r : "");
    if (typeof r !== "string") onChange(r);
  };
  return (
    <div className="min-w-0">
      <div className="relative">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void choose(e.dataTransfer.files[0]);
          }}
          className={cx("relative flex min-h-16 cursor-pointer items-center gap-3 rounded-md border-2 px-3 py-2.5 focus-within:ring-2 focus-within:ring-teal-600/40 hover:border-teal-700", original ? "border-line bg-white pr-12" : "border-dashed border-teal-700/40 bg-teal-50")}
        >
          {thumb ? <img src={thumb} alt="" className="size-12 shrink-0 rounded object-cover" /> : (
            <span className="grid size-12 shrink-0 place-items-center rounded bg-teal-800 text-white">{original?.kind === "video" ? <Film className="size-5" /> : original ? <AudioLines className="size-5" /> : <UploadIcon className="size-5" />}</span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-teal-900">{opening ? "Opening…" : original ? original.name : label}</span>
            <span className="block text-[13px] text-muted">{original ? "Click to change the file" : "Choose a file or drop it here"}</span>
          </span>
          <input
            type="file"
            aria-label={label}
            accept={(media ? accepts[media] : (Object.keys(fileTypes) as Original["kind"][])).map((k) => fileTypes[k]).join(",")}
            disabled={opening}
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
            className="sr-only"
          />
        </label>
        {original && <button type="button" aria-label={`Remove ${original.name}`} onClick={() => { setError(""); onChange(null); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted hover:bg-red-50 hover:text-red-700"><X className="size-5" /></button>}
      </div>
      {value && original && original.kind !== "image" && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          Play from
          {(["from", "to"] as const).map((k) => (
            <span key={k} className="contents">
              {k === "to" && "to"}
              <input value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} aria-label={k === "from" ? "Start" : "End"} className={cx(input, "w-20 text-center")} />
            </span>
          ))}
          of {clock(original.seconds)}
        </div>
      )}
      {(error || typeof bad === "string") && <p role="alert" className="mt-2 text-[13px] font-semibold text-red-700">{error || (bad as string)}</p>}
    </div>
  );
}
